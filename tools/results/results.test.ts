import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collect, matches, recordingHost, type Manifest } from "./export";
import { compare, details, percent, readings, workload } from "./metrics";
import { requireSamples, sampleLabel } from "./stats";
import type { Dataset, Run } from "./model";
import { structureQueries } from "./worldgen";
import { snapshot } from "./environment";

const load = (name: string): Promise<Dataset> =>
  Bun.file("scenarios/worldgen/results/" + name + ".json").json();
test("各进程先合计四区，按两侧算术平均值算变化率", async () => {
  const set = await load("sites/forge-sites-b5be468");
  expect(workload(set)).toEqual({ total: 400, center: 144, perArea: 100 });
  const row = set.rows.find((r) => r.id === "mf-fc-c2me")!;
  const average = (runs: Run[], key: "batchNs" | "readyNs") =>
    runs.flatMap((r) => r[key]!).reduce((n, t) => n + t) / runs.length / 1e9;
  const [full, ready] = readings(set, row);
  expect(full.after).toBe(average(row.candidate.runs, "batchNs"));
  expect(ready.before).toBe(average(row.baseline!.runs, "readyNs"));
  const detail = details(set, row);
  expect(detail.areas[2][0].after).toBe(
    row.candidate.runs.map((r) => r.batchNs![2]).reduce((a, b) => a + b) /
      row.candidate.runs.length /
      1e9,
  );
  expect(detail.stages.filter((s) => s.id.startsWith("minecraft:"))).toHaveLength(11);
  expect(percent(compare(full, 4, 5).percent)).toBe("+25.00%");
  expect(compare(full, 0, 1).percent).toBeUndefined();
  expect(compare(full, undefined, 1).difference).toBeUndefined();
});
test("三轮以上按进程等权，单次例外须交代原因，两轮不能公开", async () => {
  const set = await load("queries/forge-queries-b5be468");
  const row = set.rows[0];
  const runs = row.candidate.runs;
  const single = {
    ...row,
    baseline: undefined,
    candidate: { ...row.candidate, runs: runs.slice(0, 1) },
  };
  expect(() => requireSamples(single)).toThrow("singleRunReason");
  const special = { ...single, singleRunReason: "线下联机活动只开一场" };
  requireSamples(special);
  expect(sampleLabel({ count: 1, baselineCount: 0 })).toBe("单次实测");
  expect(() =>
    requireSamples({ ...special, candidate: { ...special.candidate, runs: runs.slice(0, 2) } }),
  ).toThrow("至少");
  expect(() => requireSamples({ ...single, baseline: row.baseline })).toThrow("轮数");
  requireSamples(row);
  const measured = [[1, 1, 7], [3, 5], [20]].map((ns, i) => ({
    ...runs[i],
    samples: { case: { operations: 1, ns: ns.map((v) => v * 1e6) } },
  }));
  const [m] = readings(set, { ...single, candidate: { ...row.candidate, runs: measured } });
  expect(m.after).toBe(9);
  expect(m.before).toBeUndefined();
});
test("局部查询保留九组负载，阶段分位数先按轮计算再取平均", async () => {
  const queries = await load("queries/forge-queries-b5be468");
  expect(readings(queries, queries.rows[0])).toHaveLength(9);
  const generation = await load("sites/forge-sites-b5be468");
  const row = generation.rows[0];
  const fill = details(generation, row).stages.find((s) => s.id === "后台填充执行")!;
  const p50 = row.recording!.candidate.runs.map((run) => run.stages!["后台填充执行"].p50Ns);
  expect(fill.metrics[0].after).toBe((p50[0] + p50[1] + p50[2]) / 3 / 1e6);
  expect(fill.count.after).toBe(784);
  expect(row.candidate.runs[0].stages).toBeUndefined();
  expect(row.recording!.candidate.runs[0].batchNs).toBeUndefined();
  const short = {
    ...row.recording!,
    baseline: undefined,
    candidate: { ...row.recording!.candidate, runs: row.recording!.candidate.runs.slice(0, 2) },
  };
  expect(() => requireSamples({ ...row, recording: short })).toThrow("阶段录制");
  delete row.recording!.candidate.runs[0].stages!["后台填充执行"];
  expect(details(generation, row).stages.some((m) => m.id === "后台填充执行")).toBeFalse();
});
test("旧报告缺失的主机属性留空，公开快照排除启动参数及路径", () => {
  const snapshotA = snapshot(
    {
      cpu: "Example",
      cores: 12,
      memory: 32 * 1024 ** 3,
      arch: "arm64" as const,
      os: "darwin",
      args: ["-Xmx4G", "-Xms512M", "-Dlocal=private-path"],
    },
    "example",
  );
  expect(snapshotA.logicalProcessors).toBe(12);
  expect(snapshotA.physicalCores).toBeUndefined();
  expect(snapshotA.xmxMiB).toBe(4096);
  expect(JSON.stringify(snapshotA)).not.toContain("private-path");
});
test("队列只取已完成的配对，资源或区域不同就指出冲突字段", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tickstride-import-"));
  try {
    const [A, B] = ["a", "b"].map((k) => join(dir, k));
    const run = {
      seed: 42,
      mods: { forge: "47", minecraft: "1.20.1" },
      readyNs: [1, 2, 3, 4],
      batchNs: [2, 3, 4, 5],
      timing: true,
      sites: true,
    };
    for (const d of [A, B]) {
      await Bun.write(join(d, "environment.json"), JSON.stringify({ args: ["-Xmx4G"] }));
      await Bun.write(join(d, "server.properties"), "view-distance=4");
      await Bun.write(join(d, "worldgen.json"), JSON.stringify(run));
    }
    await Bun.write(
      join(dir, "queue.json"),
      JSON.stringify({ progress: { complete: [{ A: { dir: A }, B: { dir: B } }], current: "B" } }),
    );
    const plan: Manifest = {
      id: "a",
      module: "worldgen",
      title: "实验",
      scenario: "test",
      machineId: "test",
      kind: "generation",
      date: "2027-01-01",
      artifactType: "experiment",
      source: "",
      comparison: ["关闭", "开启"],
      artifacts: [null, null],
      method: "",
      rows: [{ id: "test", label: "测试", queue: dir, verification: [], optimizers: [] }],
    };
    await expect(
      collect({
        ...plan,
        rows: [
          {
            ...plan.rows[0],
            queue: undefined,
            pairs: [
              [A, B],
              [A, B],
            ],
          },
        ],
      }),
    ).rejects.toThrow("重复使用同一报告");
    const result = await collect(plan);
    expect(result.rows[0].candidate.runs).toHaveLength(1);
    expect(result.rows[0].candidate.runs[0].stages).toBeUndefined();
    await Bun.write(
      join(B, "environment.json"),
      JSON.stringify({ args: ["-Xmx4G", "-Dtickstride.aquifer=air"] }),
    );
    await expect(collect(plan)).rejects.toThrow("settings");
    plan.changes = ["aquifer"];
    expect((await collect(plan)).rows[0].candidate.settings).toEqual(["-Dtickstride.aquifer=air"]);
    await Bun.write(join(B, "runtime.json"), JSON.stringify({ processors: 4 }));
    await expect(collect(plan)).rejects.toThrow("processors");
    await Bun.write(join(B, "worldgen.json"), JSON.stringify({ ...run, sites: false }));
    await expect(collect(plan)).rejects.toThrow("areas");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("导出实测只公开允许的硬件字段，补录不覆盖进程实际值", () => {
  const meta = {
    cpu: "sample",
    cores: 8,
    memory: 1024,
    arch: "arm64" as const,
    os: "linux" as const,
    resources: { cpuQuota: 4, started: "2027-01-01", hostname: "private" },
  };
  const env = snapshot(
    meta,
    "test",
    { processors: 4, javaArch: "aarch64" },
    { cpuQuota: 8, hostArch: "x64" },
  );
  expect(env.cpuQuota).toBe(4);
  expect(env.manualFields).toEqual(["hostArch"]);
  expect(JSON.stringify(env)).not.toContain("private");
});

test("正式计时逐个核对构建与探针，拒绝混入实验、额外追踪和不同电源条件", async () => {
  const root = await mkdtemp(join(tmpdir(), "tickstride-official-"));
  const a = join(root, "a"),
    b = join(root, "b");
  const file = join(root, "tickstride.jar");
  const plan: Manifest = {
    id: "sites",
    title: "定点生成",
    module: "worldgen",
    kind: "generation",
    scenario: "sites",
    source: "",
    date: "2027-01-02",
    machineId: "test",
    comparison: ["原组合", "加装后"],
    artifactType: "mod",
    method: "",
    artifacts: [null, "release"],
    builds: { release: file },
    rows: [{ id: "forge", label: "纯 Forge", optimizers: [], verification: [], pairs: [[a, b]] }],
  };
  const probe = (dir: string) => join(dir, "mods", "tickstride-tests-srg.jar");
  const jar = join(b, "mods", "tickstride.jar");
  const mods = { forge: "47", minecraft: "1.20.1", tickstride_tests: "1" };
  const run = {
    mods,
    timing: true,
    aquifer: "vanilla",
    mode: "forge",
    experiments: [],
    seed: 42,
    sites: true,
    readyNs: [1, 2, 3, 4],
    batchNs: [2, 3, 4, 5],
  };
  const change = (fields: object) =>
    Bun.write(
      join(b, "worldgen.json"),
      JSON.stringify({ ...run, mods: { ...mods, tickstride: "SNAPSHOT" }, ...fields }),
    );
  const env = (dir: string, power: string, args: string[] = []) =>
    Bun.write(join(dir, "environment.json"), JSON.stringify({ resources: { power }, args }));
  try {
    await Bun.write(file, "release");
    await Bun.write(jar, "release");
    for (const dir of [a, b]) {
      await Bun.write(probe(dir), "probe");
      await env(dir, "电池");
      await Bun.write(join(dir, "server.properties"), "view-distance=4");
    }
    await Bun.write(join(a, "worldgen.json"), JSON.stringify(run));
    await change({});
    const set = await collect(plan);
    expect(set.rows[0].candidate.artifact).toBe("release");
    expect(JSON.stringify(set)).not.toContain(root);
    await Bun.write(jar, "another");
    await expect(collect(plan)).rejects.toThrow("Tickstride JAR");
    await Bun.write(jar, "release");
    await Bun.write(probe(b), "other");
    await expect(collect(plan)).rejects.toThrow("探针 JAR");
    await Bun.write(probe(b), "probe");
    await env(b, "外接电源");
    await expect(collect(plan)).rejects.toThrow("power");
    await env(b, "电池", ["-javaagent:extra.jar"]);
    await expect(collect(plan)).rejects.toThrow("额外探针");
    await env(b, "电池");
    for (const flag of [{ aquifer: "air" }, { mode: "layers" }, { experiments: ["cells"] }]) {
      await change(flag);
      await expect(collect(plan)).rejects.toThrow("实验优化");
    }
    await change({ timing: false });
    await expect(collect(plan)).rejects.toThrow("阶段录制");
  } finally {
    await rm(root, { recursive: true });
  }
});

test("阶段探针可以少录 JVM 信息，录制机器、配额和堆要与计时相同", async () => {
  const { host, recording } = (await load("sites/forge-sites-b5be468")).environments;
  const same = recordingHost(host);
  matches("纯 Forge", same, recordingHost(recording));
  for (const key of ["cpu", "xmxMiB", "cpuQuota", "memoryLimitBytes"]) {
    const wrong = recordingHost({ ...recording, [key]: key === "cpu" ? "other" : 1 });
    expect(() => matches("纯 Forge", same, wrong)).toThrow(key);
  }
});

test("按测区归组高度与整列查询，分开统计重复读取和不同坐标", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tickstride-trace-"));
  try {
    await Bun.write(
      join(dir, "columns.tsv"),
      [
        [1, 14, "col", 160, 169, 3500, 1],
        [2, 14, "col", 160, 169, 1500, 0],
        [3, 14, "OCEAN_FLOOR_WG", 162, 169, 1100, 1],
        [4, 14, "col", 1610, 1615, 1300, 0],
      ]
        .map((line) => line.join("\t"))
        .join("\n"),
    );
    expect(
      await structureQueries(dir, [
        { x: 10, z: 10 },
        { x: 100, z: 100 },
      ]),
    ).toEqual([
      { heights: 1, columns: 2, distinctColumns: 1, columnCells: 1 },
      { heights: 0, columns: 1, distinctColumns: 1, columnCells: 1 },
    ]);
  } finally {
    await rm(dir, { recursive: true });
  }
});
