import { hostProperties, limits } from "./results/environment";
import { copyFile, cp, mkdir, mkdtemp, symlink } from "node:fs/promises";
import { resolve, join } from "node:path";
import { parseArgs } from "node:util";
import { forgeArgs } from "./forge";
import { Console } from "./console";
import { invoke, machine } from "./recording";
import { measure, summary, type Samples, type Result } from "./ticks";

const env = process.env;
const target = env.TICKSTRIDE_TARGET!;
const installation = resolve(env.SMOKE_DIR!);
const java = env.JAVA_HOME ? join(env.JAVA_HOME, "bin/java") : "java";
const launch = forgeArgs(env.FORGE_VERSION!);

const controller = new AbortController();
const interrupt = () => controller.abort(Error("实验中断，保留已生成的数据"));
process.once("SIGINT", interrupt);
process.once("SIGTERM", interrupt);

async function run() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      rounds: { type: "string", default: "3" },
      warmup: { type: "string", default: "200" },
      ticks: { type: "string", default: "600" },
      baseline: { type: "string" },
      candidate: { type: "string" },
      reuse: { type: "string" },
    },
  });
  const rounds = Number(values.rounds),
    warmup = Number(values.warmup),
    ticks = Number(values.ticks);
  if (
    positionals.length !== 1 ||
    positionals[0] !== "idle" ||
    ![rounds, warmup, ticks].every(Number.isSafeInteger) ||
    rounds < 1 ||
    warmup < 0 ||
    ticks < 2 ||
    warmup + ticks > 2147483647
  )
    throw Error(
      "用法：./dev benchmark suite idle [--rounds 轮数] [--warmup 预热Tick数] [--ticks 每组Tick数，至少2] [--baseline JAR] [--candidate JAR] [--reuse 旧实验目录]",
    );
  if (
    !(await Bun.file(join(installation, launch)).exists()) ||
    !(await Bun.file(join(installation, "eula.txt")).exists())
  )
    throw Error("请先运行 ./dev smoke 准备本机 Forge 冒烟实例");
  const jvm = ["-Xms1G", "-Xmx4G"];
  const artifacts = {
    baseline: values.baseline,
    candidate: values.candidate ?? join(target, env.PACK_JAR!),
    probe: join(target, env.TEST_JAR!),
  };
  await mkdir(".local/reports", { recursive: true });
  const root = await mkdtemp(resolve(".local/reports/idle-"));
  console.log(root);
  const save = (file: string, data: unknown) =>
    Bun.write(join(root, file), JSON.stringify(data, null, 2));
  await save("environment.json", {
    target,
    forge: env.FORGE_VERSION,
    scenario: "idle",
    rounds,
    warmup,
    ticks,
    artifacts,
    reuse: values.reuse,
    jvm,
    ...machine(),
    hardware: hostProperties(),
    commit: await invoke(["git", "rev-parse", "HEAD"]),
    dirty: !!(await invoke(["git", "status", "--porcelain"])),
    started: new Date().toISOString(),
  });
  for (const [key, path] of Object.entries(artifacts))
    if (path) await copyFile(path, join(root, key + ".jar"));
  await copyFile(
    join(values.reuse ?? "scenarios/idle", "server.properties"),
    join(root, "server.properties"),
  );
  const snapshot = join(root, "snapshot/world");
  async function execute(name: string, group?: "baseline" | "candidate") {
    controller.signal.throwIfAborted();
    const dir = join(root, name);
    await mkdir(join(dir, "mods"), { recursive: true });
    await symlink(join(installation, "libraries"), join(dir, "libraries"));
    await symlink(join(installation, "eula.txt"), join(dir, "eula.txt"));
    await copyFile(join(root, "server.properties"), join(dir, "server.properties"));
    const args = [java, ...jvm];
    if (group) {
      await cp(snapshot, join(dir, "world"), { recursive: true });
      await copyFile(join(root, "probe.jar"), join(dir, "mods/tickstride-tests.jar"));
      if (artifacts[group])
        await copyFile(join(root, group + ".jar"), join(dir, "mods/tickstride.jar"));
      args.push("-Dtickstride.ticks=" + ticks, "-Dtickstride.warmup=" + warmup);
    }
    const server = new Console(dir);
    if (group) await save(join(name, "resources.json"), limits());
    console.log("启动 " + name);
    try {
      await server.start([...args, "@" + launch, "--nogui"], dir, controller.signal);
      if (group)
        await server.waitFor(
          /Tickstride 逐 Tick 采样完成/,
          0,
          60000 + (ticks + warmup) * 250,
          controller.signal,
        );
    } finally {
      await server.stop();
    }
    controller.signal.throwIfAborted();
    const log = await Bun.file(server.log).text();
    if (!log.includes("All dimensions are saved")) throw Error("未确认世界保存：" + server.log);
  }
  if (values.reuse) {
    const previous = join(values.reuse, "snapshot/world");
    if (!(await Bun.file(join(previous, "level.dat")).exists()))
      throw Error("实验目录中未找到基准世界");
    await cp(previous, snapshot, { recursive: true });
  } else await execute("snapshot");
  const results: Result[] = [];
  let initialTime: number | undefined;
  for (let round = 1; round <= rounds; round++) {
    const groups = ["baseline", "candidate"] as const;
    for (const group of round % 2 ? groups : [...groups].reverse()) {
      const name = round + "-" + group;
      await execute(name, group);
      const data: Samples = await Bun.file(join(root, name, "ticks.json")).json();
      initialTime ??= data.initialGameTime;
      if (
        data.initialGameTime !== initialTime ||
        Boolean(data.mods.tickstride) !== Boolean(artifacts[group])
      )
        throw Error("世界起点或 Tickstride 加载状态不符：" + name);
      const result = { round, group, ...measure(data, ticks, warmup) };
      await save(name + "/metrics.json", result);
      results.push(result);
    }
  }
  await save("results.json", results);
  const report = summary(results, warmup);
  await Bun.write(join(root, "report.md"), report);
  console.log(report);
}
run().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
