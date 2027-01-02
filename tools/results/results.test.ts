import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collect, type Manifest } from "./export";
import { compare, details, percent, readings, workload } from "./metrics";
import type { Dataset } from "./model";
import { snapshot } from "./environment";

const load = (name: string): Promise<Dataset> =>
  Bun.file("scenarios/worldgen/results/" + name + ".json").json();
test("原始纳秒先合计再算变化，分区和全程分开", async () => {
  const set = await load("sites/forge-sites-b5be468");
  expect(workload(set)).toEqual({ total: 400, center: 144, perArea: 100 });
  const row = set.rows.find((r) => r.id === "mf-fc-c2me")!;
  expect(readings(set, row).map((r) => percent(r.percent))).toEqual(["−35.31%", "−36.46%"]);
  const detail = details(set, row);
  expect(percent(detail.areas[2][0].percent)).toBe("−35.42%");
  expect(detail.stages.filter((s) => s.id.startsWith("minecraft:"))).toHaveLength(11);
  const noise = readings(
    set,
    set.rows.find((r) => r.id === "mf-fc-noise")!,
  )[0];
  expect(noise.difference!.toFixed(3)).toBe("0.102");
  expect(percent(noise.percent)).toBe("+1.53%");
  expect(compare(noise, 0, 1).percent).toBeUndefined();
  expect(compare(noise, undefined, 1).difference).toBeUndefined();
});
test("查询按进程取两次中位数，含水层独立记录后台任务", async () => {
  const queries = await load("queries/forge-queries-8d69355");
  const items = readings(queries, queries.rows[0]);
  expect(items).toHaveLength(9);
  expect(items.find((m) => m.id === "adjacent")?.after).toBe(28.598708);
  const water = await load("aquifer/forge-aquifer");
  const fill = details(water, water.rows[0]).stages.find((s) => s.id === "后台填充执行")!;
  expect(fill.metrics[0].after.toFixed(3)).toBe("12.273");
  expect(fill.count.after).toBe(784);
  expect(readings(water, water.rows[0])[0].after.toFixed(3)).toBe("8.241");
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
