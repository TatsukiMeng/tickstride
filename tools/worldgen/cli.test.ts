import { expect, test } from "bun:test";
import { chmod, copyFile, mkdtemp, readdir, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Console } from "../console";
import type { Progress } from "./pairs";

// 用独立目录中的短命令代替 Gradle 和游戏。实际执行 dev、队列、文件复制、控制台和报告。
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "tickstride-cli-"));
  const file = (name: string) => join(dir, name);
  const command = async (name: string, body: string) => {
    await Bun.write(file(name), "#!/bin/sh\nset -eu\n" + body + "\n");
    await chmod(file(name), 0o755);
  };
  await copyFile("dev", file("dev"));
  await symlink(resolve("tools"), file("tools"));
  await Bun.write(file("targets/default"), "test/forge\n");
  await Bun.write(
    file("targets/test/forge/target.properties"),
    "WRAPPER=gradlew\nPACK_JAR=build/tickstride.jar\nTEST_JAR=probe.jar\nSMOKE_DIR=forge\nFORGE_VERSION=fixture\n",
  );
  await Bun.write(file("forge/libraries/net/minecraftforge/forge/fixture/unix_args.txt"), "");
  await Bun.write(file("forge/eula.txt"), "");
  await command("bin/pmset", "echo 'AC Power'");
  await command("bin/git", 'if [ "$1" = rev-parse ]; then echo fixture; fi');
  await command(
    "targets/test/forge/gradlew",
    `case "$*" in
  *renameGameTestJar*) printf x >> builds; echo probe > targets/test/forge/probe.jar ;;
  *replayCells*) echo "$*" ;;
  *compileBenchJava*) exit 0 ;;
  *) exit 2 ;;
esac`,
  );
  const cli = (...args: string[]) => {
    const run = Bun.spawnSync(["./dev", "benchmark", ...args], {
      cwd: dir,
      env: { ...process.env, PATH: file("bin") + ":" + process.env.PATH, JAVA_HOME: dir },
    });
    if (run.exitCode !== 0) throw Error(run.stderr.toString());
    return run.stdout.toString();
  };
  return { file, command, cli, remove: () => rm(dir, { recursive: true, force: true }) };
}

test("配对 CLI 只准备一次出生区，未命中停止，恢复时沿用冻结输入", async () => {
  const { file, command, cli, remove } = await fixture();
  const run = (...args: string[]) => cli("suite", "worldgen", ...args);
  try {
    await command(
      "bin/java",
      `if [ "$1" = --version ]; then echo fixture; exit; fi
echo 'Done (1s)!'
case "$*" in
  *-Dtickstride.worldgen=true*)
    test "$(cat world/level.dat)" = origin
    test "$(cat mods/probe.jar)" = probe
    echo changed > world/level.dat
    evidence='{}'
    case "$*" in
      *-Dtickstride.cells=true*)
        printf B >> "$JAVA_HOME/order"
        evidence='{"cells":"hit"}'
        if [ "$(cat "$JAVA_HOME/order")" = SABB ]; then evidence='{"cells":"miss"}'; fi ;;
      *) printf A >> "$JAVA_HOME/order" ;;
    esac
    echo '{"seed":"20261231","amplified":false,"mode":"forge","timing":true,"aquifer":"vanilla","readyNs":[1,1,1,1],"batchNs":[2,2,2,2],"mods":{},"differences":{},"evidence":'$evidence'}' > worldgen.json
    echo 'Tickstride 世界生成采样完成' ;;
  *)
    printf S >> "$JAVA_HOME/order"
    mkdir world; echo origin > world/level.dat ;;
esac
read -r line
test "$line" = stop
echo 'All dimensions are saved'`,
    );
    expect(() => run("pair", "--reuse", "--pairs", "2", "--vs", "--cells")).toThrow("未命中 cells");
    const reports = file(".local/reports");
    const [name] = await readdir(reports);
    const root = join(reports, name);
    const progress = async () =>
      (await Bun.file(join(root, "queue.json")).json()).progress as Progress;
    const partial = await progress();
    expect(partial.complete).toHaveLength(1);
    expect(partial.failure).toContain("B 组 四批测量未命中 cells");
    const spawn = (await readdir(root)).find((name) => name.startsWith("spawn-"))!;
    const cost = await Bun.file(join(root, spawn, "cost.json")).json();
    expect(cost.totalMs).toBeGreaterThan(0);
    expect(partial.elapsedSeconds!).toBeGreaterThan(cost.totalMs / 1000);
    expect(run("status", root)).toContain("已完成 1/2");
    expect(run("resume", root, "--plan")).toContain("按完整对估算剩余");
    await Bun.write(file("targets/test/forge/probe.jar"), "new");
    expect(run("resume", root)).toContain("已完成 2/2");
    expect((await progress()).complete[0]).toEqual(partial.complete[0]);
    expect((await progress()).elapsedSeconds!).toBeGreaterThan(partial.elapsedSeconds!);
    expect(run("resume", root)).toContain("需启动 0 次");
    expect(await Bun.file(file("builds")).text()).toBe("x");
    expect(await Bun.file(file("order")).text()).toBe("SABBBA");
    const report = await Bun.file(join(root, "report.md")).text();
    expect(report).toContain("| 2 | BA |");
    expect(report).toContain("占队列用时");
    expect(report).toContain("命中 cells");
    expect(report).not.toContain("未命中");
  } finally {
    await remove();
  }
}, 15000);

test("组件服未加载计算类时拒绝热替换，切换实例和采集失败后保留上次输入", async () => {
  const { file, command, cli, remove } = await fixture();
  const base = file(".local/reports/cells-test-forge");
  const instance = file("first");
  const server = new Console(instance);
  try {
    await Bun.write(base + ".txt", instance);
    await server.start(
      [
        "sh",
        "-c",
        `echo 'Done (1s)!'
while read -r line; do
  if [ "$line" = stop ]; then exit; fi
  if [ -f cells.bin ]; then echo 'Tickstride 插值失败，采集错误'
  else echo data > cells.bin; echo 'Tickstride 插值完成'; fi
done`,
      ],
      instance,
    );
    expect(cli("cells", "capture")).toContain("插值完成");
    await command(
      "bin/jdb",
      `echo "> No class named 'io.github.tatsukimeng.tickstride.bench.CellInterpolation'"`,
    );
    expect(() => cli("cells", "reload")).toThrow("目标 JVM 尚未加载");
    expect(() => cli("cells", "capture")).toThrow("采集错误");
    await server.stop();
    await Bun.write(base + ".txt", file("second"));
    const input = join(instance, "cells.bin");
    expect(cli("cells", "status")).toContain(input);
    expect(cli("cells", "replay")).toContain("-PcellInput=" + input);
  } finally {
    await server.stop();
    await remove();
  }
}, 10000);

test("矩阵分批运行，第二侧失败后恢复原构建，按 A、B 归档不同顺序的计时与组件结果", async () => {
  const { file, command, cli, remove } = await fixture();
  const matrix = (...args: string[]) => cli("suite", "worldgen", "matrix", ...args);
  try {
    const build = { revision: "release", jar: "tickstride.jar", probe: "specified.jar" };
    const plan = {
      machineId: "test",
      pairs: 2,
      build,
      datasets: [
        {
          kind: "generation",
          id: "sites",
          sites: true,
          recording: ["--verify-noise"],
          title: "固定区域",
          source: "report.md",
          rows: [{ id: "forge", label: "纯 Forge", mods: ["upstream.jar"] }],
        },
        {
          kind: "queries",
          id: "queries",
          component: "columns",
          title: "整列",
          source: "report.md",
          rows: [{ id: "q", label: "纯 Forge" }],
        },
      ],
    };
    await Bun.write(file("plan.json"), JSON.stringify(plan));
    expect(matrix("plan", "plan.json")).toContain("合计需启动 13 次");
    await Bun.write(
      file("conflict.json"),
      JSON.stringify({ ...plan, datasets: [{ ...plan.datasets[0], recording: ["--timing"] }] }),
    );
    expect(() => matrix("plan", "conflict.json")).toThrow("阶段录制");
    expect(() => matrix("plan", "plan.json", "--only", "bad")).toThrow("可用");
    expect(matrix("plan", "plan.json", "--only", "queries")).toContain("合计需启动 5 次");
    expect(await Bun.file(file("builds")).exists()).toBeFalse();
    for (const name of [build.jar, build.probe, "upstream.jar"])
      await Bun.write(file(name), "original");
    await command(
      "bin/java",
      `if [ "$1" = --version ]; then echo fixture; exit; fi
case "$1" in *WorldgenSummary.java) echo summary;exit;;esac
echo 'Done (1s)!'
order="$JAVA_HOME/order"
if test -f mods/tickstride.jar; then test "$(cat mods/tickstride.jar)" = original; fi
if test -f mods/probe.jar; then test "$(cat mods/probe.jar)" = original; fi
case "$*" in
 *-Dtickstride.worldgen=true*)
  test "$(cat mods/upstream.jar)" = original
  timing=false
  case "$*" in *-Dtickstride.timing=true*) timing=true;;esac
  if test -f mods/tickstride.jar; then printf B >> "$order"; else printf A >> "$order"; fi
  if [ "$(cat "$order")" = AB ];then echo 'Encountered an unexpected exception';else
    echo '{"seed":"20261231","amplified":false,"mode":"forge","timing":'$timing',"sites":true,"aquifer":"vanilla","readyNs":[1,1,1,1],"batchNs":[2,2,2,2],"mods":{},"differences":{}}' > worldgen.json
    echo 'Tickstride 世界生成采样完成'
  fi;;
 *-Dtickstride.queries=columns*)
  test "$(cat world/level.dat)" = origin
  echo changed > world/level.dat
  case "$*" in *worldgen.columns=false*)printf a >> "$order";;*)printf b >> "$order";;esac
  echo '{"mods":{"tickstride":"1"},"samples":{"query":{"operations":2,"ns":[5,4,3],"results":[1,2,3]}}}' > queries.json
  echo 'Tickstride 世界生成采样完成';;
 *) printf S >> "$order";mkdir world; echo origin > world/level.dat;;
esac
read -r line;test "$line" = stop;echo 'All dimensions are saved'`,
    );
    expect(() => matrix("run", "plan.json", "--only", "timing")).toThrow("unexpected exception");
    const reports = file(".local/reports");
    const root = join(reports, (await readdir(reports))[0]);
    expect(matrix("status", root)).toContain("B 组");
    for (const name of [build.jar, build.probe, "upstream.jar"])
      await Bun.write(file(name), "changed");
    matrix("resume", root, "--only", "timing");
    expect(matrix("status", root)).toContain("合计需启动 9 次");
    expect(() => matrix("export", root)).toThrow("没有完整数据集");
    matrix("resume", root);
    expect(matrix("resume", root)).toContain("合计需启动 0 次");
    expect(matrix("export", root)).toContain("queries.export.json");
    const read = (name: string) => Bun.file(join(root, name)).json();
    const sites = await read("sites.export.json");
    const queries = await read("queries.export.json");
    expect(sites.rows[0].order).toEqual(["AB", "BA"]);
    expect(sites.rows[0].recording.pairs).toHaveLength(2);
    expect(sites.rows[0].pairs[0][1]).not.toBe(sites.rows[0].recording.pairs[0][1]);
    expect(sites.builds).toEqual(queries.builds);
    expect(queries.changes).toEqual(["worldgen.columns"]);
    const dir = queries.rows[0].pairs[1][0];
    expect((await Bun.file(join(dir, "environment.json")).json()).args).toContain(
      "-Dtickstride.worldgen.columns=false",
    );
    expect(await Bun.file(file("order")).text()).toBe("ABABBAABBASabba");
    expect(await Bun.file(file("builds")).exists()).toBeFalse();
  } finally {
    await remove();
  }
}, 30000);
