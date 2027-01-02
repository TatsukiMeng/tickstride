import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { comparison, describe, measurePairs, status, summary, type Progress } from "./pairs";
import { freeze } from "./queue";

test("先解析真实开关和世界输入，避免无效启动", () => {
  const plan = comparison(["--plan", "--mode", "surface", "--vs", "--sky", "--mode", "surface"]);
  expect(plan.goal).toBe(3);
  expect(comparison(["--pairs", "1", "--vs", "--sky"]).goal).toBe(1);
  expect(plan.groups.B.timing).toBe(true);
  expect(describe(plan.groups, 1, false)).toContain("2 次，顺序 AB");
  expect(describe(plan.groups, 3, true)).toContain("7 次（含准备出生区），顺序 AB、BA、AB");
  expect(describe(plan.groups, 3, false, 1)).toContain("4 次，顺序 BA、AB");
  expect(() =>
    comparison(["--sky", "--vs", "--edges", "--cells", "--aquifer", "air", "--sky"]),
  ).toThrow("相同");
  expect(() => comparison(["--flora", "--vs", "--placement", "--flora"])).toThrow("相同");
  expect(() => comparison(["--vs", "--audit"])).toThrow("冲突");
  expect(() => comparison(["--vs", "--sites"])).toThrow("区域");
  expect(() => comparison(["--vs", "--seed", "2"])).toThrow("种子");
  expect(() => comparison(["--pairs", "-1", "--vs", "--sky"])).toThrow("正整数");
  expect(() => comparison(["--pairs", "1e2", "--vs", "--sky"])).toThrow("正整数");
  expect(() => comparison(["--pairs", "--vs", "--sky"])).toThrow("正整数");
  expect(comparison(["--pairs=3", "--vs", "--sky"]).goal).toBe(3);
  expect(() => comparison(["--vs", "--pack", "example"])).toThrow("整合包");
  expect(() => comparison(["--reuse", "--vs", "mod.jar"])).toThrow("复用出生区");
});

test("只提交完整配对，失败从断点重做该对，完成后恢复零启动", async () => {
  const state: Progress = { goal: 3, complete: [] };
  const groups: string[] = [];
  const updates: string[] = [];
  const next = async (g: string) => {
    groups.push(g);
    if (groups.length === 4) throw Error("采样失败");
    return { ready: 1, full: g === "A" ? 2 : 1.8, seconds: 4, dir: g + groups.length };
  };
  const save = async () => {
    updates.push(status(state));
  };
  await expect(measurePairs(state, next, save)).rejects.toThrow("采样失败");
  expect(groups.join("")).toBe("ABBA");
  expect(state.complete).toHaveLength(1);
  expect(status(state)).toContain("采样失败");
  expect(summary(state.complete)).toContain("初筛");
  await measurePairs(state, next, save);
  expect(groups.join("")).toBe("ABBABAAB");
  expect(state.complete[1].B.dir).toBe("B5");
  expect(state.complete[1].A.dir).toBe("A6");
  expect(state.failure).toBeUndefined();
  await measurePairs(state, next, save);
  expect(groups).toHaveLength(8);
  expect(updates.at(-1)).toContain("3/3");
  expect(summary(state.complete)).toContain("-10.00%");
  expect(summary(state.complete)).not.toContain("初筛");
  state.complete[1].B.full = 3;
  expect(summary(state.complete)).toContain("各对收益方向不一致");
});

test("按未舍入的两组均值算用时变化，保留逐对波动", () => {
  const run = (full: number, ready = 1) => ({ dir: "run", ready, full, seconds: 20 });
  const report = summary([
    { A: run(6.185036666), B: run(5.190644292, 1.0004) },
    { A: run(6.437599541), B: run(5.188360667, 1.0004) },
    { A: run(6.489308167), B: run(5.337968209) },
  ]);
  expect(report).toContain("就绪平均耗时变化 0.03%");
  expect(report).toContain("FULL 平均耗时变化 -17.76%");
  expect(report).toContain("逐对变化 -19.41% 至 -16.08%");
});

test("配对报告同时保留两侧的有效设置和实际命中", () => {
  const { groups } = comparison(["--mode", "surface", "--vs", "--mode", "surface", "--sky"]);
  const A = { dir: "a", ready: 1, full: 2, seconds: 3, evidence: { surface: "hit" } } as const;
  const B = {
    ...A,
    dir: "b",
    evidence: { surface: "hit", cells: "hit", edges: "hit", sky: "hit", air: "untracked" },
  } as const;
  const report = summary(
    [
      { A, B },
      { A, B },
    ],
    groups,
  );
  expect(report).toContain("scheduler=surface");
  expect(report).toContain("aquifer=air");
  expect(report).toContain("A 组四批测量中命中 surface");
  expect(report).toContain("B 组四批测量中命中 surface、cells、edges、sky，未采集 air");
  expect(report.match(/未采集 air/g)).toHaveLength(1);
});

test("区分累计执行和有效计时，按下一组扣除本对已完成的时间", () => {
  const A = { dir: "a", ready: 4, full: 5, seconds: 30 };
  const B = { dir: "b", ready: 6, full: 7, seconds: 50 };
  const progress: Progress = { goal: 3, complete: [{ A, B }], elapsedSeconds: 100 };
  expect(status(progress)).toContain("累计 100.0 秒");
  expect(status(progress)).toContain("估算剩余 160 秒");
  expect(status({ ...progress, current: "A" })).toContain("估算剩余 110 秒");
  const report = summary(progress.complete, undefined, progress.elapsedSeconds);
  expect(report).toContain("完整配对用时 80.0 s");
  expect(report).toContain("FULL 计时合计 12.000 s，占队列用时的 12.00%");
});

test("冻结两侧同名配置，复用同一 JAR，写入源目录不会改变实验", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pair-"));
  try {
    const jar = join(dir, "mod.jar"),
      probe = join(dir, "test.jar");
    const a = join(dir, "a", "mod.toml"),
      b = join(dir, "b", "mod.toml");
    for (const [f, data] of [
      [a, "A"],
      [b, "B"],
      [jar, "original"],
      [probe, "probe"],
    ])
      await Bun.write(f, data);
    const { groups } = comparison(["--config", a, jar, "--vs", "--config", b, jar]);
    const frozen = await freeze(dir, groups, { base: dir, launch: "@fixture" }, probe);
    await Bun.write(a, "new");
    await Bun.write(jar, "new");
    await Bun.write(probe, "new");
    expect(frozen.groups.A.mods).toEqual(frozen.groups.B.mods);
    expect(await Bun.file(frozen.groups.A.mods[0]).text()).toBe("original");
    expect(await Bun.file(frozen.groups.A.config!).text()).toBe("A");
    expect(await Bun.file(frozen.groups.B.config!).text()).toBe("B");
    expect(await Bun.file(frozen.probe).text()).toBe("probe");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("命令预览无需构建，已完成目录只读查询或补足预览", async () => {
  const dir = await mkdtemp(join(tmpdir(), "queue-"));
  const cli = (...args: string[]) => {
    const run = Bun.spawnSync(["./dev", "benchmark", "suite", "worldgen", ...args]);
    if (run.exitCode !== 0) throw Error(run.stderr.toString());
    return run.stdout.toString();
  };
  try {
    expect(cli("pair", "--plan", "--pairs", "3", "--vs", "--sky")).toContain(
      "6 次，顺序 AB、BA、AB",
    );
    const { groups } = comparison(["--vs", "--sky"]);
    const A = { dir: "a", ready: 1, full: 2, seconds: 3 };
    const fixture = JSON.stringify({
      groups,
      reuse: false,
      progress: { goal: 1, complete: [{ A, B: A }] },
    });
    await Bun.write(join(dir, "queue.json"), fixture);
    expect(cli("status", dir)).toContain("已完成 1/1 对");
    expect(cli("resume", dir)).toContain("需启动 0 次");
    expect(cli("resume", dir, "--pairs", "3", "--plan")).toContain("顺序 BA、AB");
    expect(await Bun.file(join(dir, "queue.json")).text()).toBe(fixture);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
