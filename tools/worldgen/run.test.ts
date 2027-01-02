import { expect, test } from "bun:test";
import { mkdtemp, rm, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Console } from "../console";
import { checkPower, exclusive } from "./host";
import { checkReference, scenario } from "./options";
import { queryInputs, querySnapshot } from "./queries";
import { checkHits, runServer, setup, validateRun } from "./run";
import { worldgenReport } from "../worldgen-report";

async function temporary(fn: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), "tickstride-wg-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("纯计时在解析时排除核对和诊断参数", () => {
  for (const option of [
    ["--detail"],
    ["--trace-queries"],
    ["--structures"],
    ["--samples"],
    ["--audit"],
    ["--reach"],
    ["--verify-noise"],
    ["--verify-surface"],
    ["--verify-carvers"],
    ["--reference", "ref"],
    ["--aquifer", "check"],
  ]) {
    expect(() => scenario(["--timing", ...option])).toThrow("冲突");
    expect(() => scenario(option, true)).toThrow("冲突");
  }
  expect(scenario(["--structures"]).flags).toEqual([
    "-Dtickstride.traceQueries=true",
    "-Dtickstride.detail=true",
    "-Dtickstride.structures=true",
  ]);
  expect(scenario(["--samples"]).flags).toEqual(["-Dtickstride.samples=true"]);
  const flags = scenario(["--sky", "--flora", "--timing"]).flags;
  for (const key of ["flora", "placement", "sky", "edges", "cells", "timing"])
    expect(flags).toContain("-Dtickstride." + key + "=true");
  expect(flags).toContain("-Dtickstride.aquifer=air");
  expect(scenario(["--sky", "--audit"]).aquifer).toBe("check");
  expect(scenario(["--verify-noise"]).flags).toEqual([
    "-Dtickstride.verifyNoise=true",
    "-Dtickstride.verifyCarvers=true",
    "-Dtickstride.verifySurface=true",
  ]);
  expect(scenario(["--sites", "--disable", "blocks,biomes,columns"]).flags).toEqual([
    "-Dtickstride.sites=true",
    "-Dtickstride.worldgen.columns=false",
    "-Dtickstride.worldgen.biomes=false",
    "-Dtickstride.worldgen.blocks=false",
  ]);
  expect(() => scenario(["--disable", "heights"])).toThrow("--disable");
  expect(() => scenario(["--seed", "9223372036854775808"])).toThrow("64 位");
  expect(scenario(["--seed=-9223372036854775808"]).seed).toBe("-9223372036854775808");
});

test("旧快照可复用，纯计时或缺失字段在启动前报错", () =>
  temporary(async (dir) => {
    const ref = scenario(["--reference", dir, "--verify-noise"]);
    const json = join(dir, "worldgen.json");
    await Bun.write(json, JSON.stringify({ seed: 20261231, timing: true }));
    await expect(checkReference(ref)).rejects.toThrow("缺少区块快照");
    await Bun.write(json, JSON.stringify({ seed: 20261231 }));
    await Bun.write(join(dir, "10080-10000.nbt"), "sample");
    await Bun.write(join(dir, "environment.json"), JSON.stringify({ args: [] }));
    await expect(checkReference(ref)).rejects.toThrow("--verify-noise");
    await Bun.write(join(dir, "environment.json"), JSON.stringify({ args: ref.flags }));
    await checkReference(ref);
    await expect(checkReference({ ...ref, sites: true })).rejects.toThrow("区域");
    await Bun.write(json, JSON.stringify({ seed: 20261231, sites: true }));
    await Bun.write(join(dir, "10230-9994.nbt"), "sample");
    await checkReference({ ...ref, sites: true });
    await expect(checkReference({ ...ref, amplified: true })).rejects.toThrow("世界类型");
  }));

test("四批完成且采样方式一致才记入结果", () => {
  const input = scenario(["--timing", "--mode", "surface"]);
  const run = {
    seed: 20261231,
    mode: "surface",
    aquifer: "vanilla",
    timing: true,
    warmupNs: 2000000000,
    warmupSurface: true,
    measuredSurface: true,
    readyNs: [1, 2, 3, 4],
    batchNs: [2, 3, 4, 5],
    mods: {},
    differences: {},
  };
  validateRun(input, run);
  expect(() => validateRun(input, { ...run, sites: true })).toThrow("采样模式");
  expect(() => validateRun(scenario(["--timing", "--disable", "columns"]), run)).toThrow(
    "正式 JAR",
  );
  const text = worldgenReport(run, "", false);
  expect(text).toContain("纯计时，首批预热 2.000 s");
  expect(text).toContain("是 / 是");
  expect(() => validateRun(input, { ...run, batchNs: [2] })).toThrow("四批");
  expect(() => validateRun(input, { ...run, timing: false })).toThrow("采样模式");
  expect(() => validateRun(input, { ...run, readyNs: [4, 1, 2, 3] })).toThrow("四批");
});

test("预热命中不能代替四批测量，未采集项另列", () => {
  const run = {
    timing: true,
    seed: 1,
    readyNs: [1, 2, 3, 4],
    batchNs: [2, 3, 4, 5],
    warmupNs: 10,
    warmupSurface: true,
    measuredSurface: false,
    mods: {},
    differences: {},
    evidence: { surface: "miss", cells: "hit", tags: "untracked" } as const,
  };
  const report = worldgenReport(run, "", false);
  expect(report).toContain("是 / 否");
  expect(report).toContain("命中 cells，未命中 surface，未采集 tags");
  expect(() => checkHits(run, "input")).toThrow("未命中 surface，请检查 input/report.md");
  checkHits({ ...run, evidence: { tags: "untracked" } }, "input");
  checkHits({ ...run, timing: false, evidence: { cells: "miss" } }, "input");
  expect(() => checkHits({ ...run, timing: false, evidence: { air: "miss" } }, "input")).toThrow(
    "未命中 air",
  );
});

test("整合包只复制依赖与配置，使用新世界和独立端口", () =>
  temporary(async (dir) => {
    const base = join(dir, "pack"),
      out = join(dir, "run");
    await mkdir(out);
    await mkdir(join(base, "mods"), { recursive: true });
    await Bun.write(join(base, "eula.txt"), "");
    await Bun.write(join(base, "mods", "a.jar"), "local");
    await Bun.write(join(base, "config", "a.toml"), "original");
    await Bun.write(join(base, "world", "level.dat"), "private");
    await Bun.write(join(dir, "test.jar"), "probe");
    const pack = scenario(["--pack", "example", "--amplified"]);
    await setup(out, { base, launch: "@fixture" }, pack, join(dir, "test.jar"));
    expect(await Bun.file(join(out, "world", "level.dat")).exists()).toBe(false);
    expect(await Bun.file(join(out, "mods", "a.jar")).text()).toBe("local");
    await Bun.write(join(out, "config", "a.toml"), "run");
    expect(await Bun.file(join(base, "config", "a.toml")).text()).toBe("original");
    expect(await readFile(join(out, "server.properties"), "utf8")).toContain("server-port=0");
    expect(() => scenario(["--pack", "example", "--decoration", "local"])).toThrow("跨区");
  }));

test("接电允许继续，电池供电和并发运行不会占用后续队列", () =>
  temporary(async (dir) => {
    checkPower("Now drawing from 'AC Power'");
    expect(() => checkPower("Now drawing from 'Battery Power'")).toThrow("电池");
    const task = () => exclusive(async () => 42, dir);
    await exclusive(async () => {
      await expect(task()).rejects.toThrow("已有世界生成实验");
    }, dir);
    await expect(task()).resolves.toBe(42);
  }));

const ready = "echo 'Done (1s)!'";
const loop =
  'while read -r line; do if [ "$line" = stop ]; then echo "All dimensions are saved"; exit 0; fi; done';
const cmd = (body: string) => ["sh", "-c", ready + "; " + body + "; " + loop];

test("区块任务报错立即读到错误、停止测试服，保留诊断", () =>
  temporary(async (dir) => {
    const error =
      "Error executing task on Chunk source main thread executor for minecraft:overworld";
    await expect(
      runServer(dir, cmd("echo '" + error + "'"), new AbortController().signal, 30000),
    ).rejects.toThrow(error);
    expect(new Console(dir).active()).toBe(false);
    expect(await Bun.file(join(dir, "console.log")).text()).toContain(error);
  }));

test("取消采样保留已保存世界，未确认保存不能算成功", () =>
  temporary(async (dir) => {
    const ctrl = new AbortController();
    const task = runServer(dir, cmd(":"), ctrl.signal, 30000);
    setTimeout(() => ctrl.abort(Error("取消测量")), 250);
    await expect(task).rejects.toThrow("取消测量");
    expect(new Console(dir).active()).toBe(false);
    const noSave = [
      "sh",
      "-c",
      ready + "; echo 'All dimensions are saved'; echo 'Tickstride 世界生成采样完成'; read -r stop",
    ];
    await expect(runServer(dir, noSave, new AbortController().signal, 1000)).rejects.toThrow(
      "未确认保存",
    );
  }));

test("停服写出保存日志后异常退出的进程不能计入样本", () =>
  temporary(async (dir) => {
    const fail = [
      "sh",
      "-c",
      ready +
        "; echo 'Tickstride 世界生成采样完成'; read -r stop; echo 'All dimensions are saved'; exit 7",
    ];
    await expect(runServer(dir, fail, new AbortController().signal, 1000)).rejects.toThrow(
      "异常退出（7）",
    );
  }));

test("丢弃 stop 的测试进程会被回收，不触碰另一个实例", () =>
  temporary(async (dir) => {
    const a = new Console(join(dir, "a")),
      b = new Console(join(dir, "b"));
    try {
      await a.start(["sh", "-c", ready + "; while read -r cmd; do :; done"], dir);
      await b.start(cmd(":"), dir);
      await expect(a.stopOwned(20)).rejects.toThrow("仍在运行");
      expect(a.active()).toBe(false);
      expect(b.active()).toBe(true);
    } finally {
      await b.stop();
      await a.stopOwned(10);
    }
  }));

test("组件测试只运行选中的公共路径，保留正式组件开关", () => {
  expect(queryInputs([]).component).toBe("all");
  for (const group of ["columns", "biomes", "blocks"]) {
    const input = queryInputs([group, "--disable", group, "tickstride.jar"]);
    expect(input.component).toBe(group);
    expect(input.flags).toEqual(["-Dtickstride.worldgen." + group + "=false"]);
    expect(input.mods[0]).toEndWith("/tickstride.jar");
  }
  expect(() => queryInputs(["--sites"])).toThrow("queries");
  expect(() => queryInputs(["--reference", "base"])).toThrow("queries");
  expect(() => queryInputs(["--reuse"])).toThrow("组件报告目录");
});

test("组件复用同一出生区，独立保存并在构建前拒绝错配", () =>
  temporary(async (dir) => {
    const input = queryInputs(["blocks", "--reuse", dir, "--disable", "blocks"]);
    const meta = join(dir, "environment.json");
    await Bun.write(meta, JSON.stringify({ args: ["-Dtickstride.worldgen=true"] }));
    await expect(querySnapshot(input)).rejects.toThrow("组件报告");
    await Bun.write(
      meta,
      JSON.stringify({ args: ["-Dtickstride.queries=all"], scenario: scenario([]) }),
    );
    await expect(querySnapshot(input)).rejects.toThrow("缺少出生区");
    const saved = join(dir, "world", "level.dat");
    await Bun.write(saved, "source");
    for (const change of [{ seed: "7" }, { amplified: true }, { pack: "example" }])
      await expect(querySnapshot({ ...input, ...change })).rejects.toThrow("种子");
    const world = await querySnapshot(input);
    const out = join(dir, "copy");
    await mkdir(out);
    await setup(out, { base: dir, launch: "@fixture" }, input, undefined, world);
    const copy = join(out, "world", "level.dat");
    expect(await Bun.file(copy).text()).toBe("source");
    await Bun.write(copy, "changed");
    expect(await Bun.file(saved).text()).toBe("source");
  }));
