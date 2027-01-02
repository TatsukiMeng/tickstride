import { expect, test } from "bun:test";
import { mkdtemp, mkdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { java } from "./host";
import { invoke } from "../recording";
import { readStages } from "../results/worldgen";
import type { Run } from "../results/model";

test("按顶层类型离线读取多份 JFR，区分命名空间、结构和缺失的随机计数", async () => {
  const root = await mkdtemp(join(tmpdir(), "placements-"));
  const empty = join(root, "empty");
  const detail = join(root, "detail");
  const file = join(detail, "generation.jfr");
  const query = (...args: string[]) =>
    invoke(["./dev", "benchmark", "suite", "worldgen", "placements", ...args]);
  try {
    await mkdir(empty);
    await mkdir(detail);
    await invoke([java, "tools/worldgen/PlacementFixture.java", empty, detail]);
    const before = await stat(file);
    const run: Run = { environmentId: "recording", pair: 1 };
    await readStages(new Map([[file, run]]), [
      { x: 10230, z: 9994 },
      { x: 10065, z: 9993 },
    ]);
    expect(run.structurePlacements?.[0]).toEqual({ count: 0, coveredNs: 0 });
    expect(run.structurePlacements?.[1].count).toBe(1);
    expect(run.structureQueries?.[1]).toEqual({
      heights: 0,
      columns: 1,
      distinctColumns: 1,
      columnCells: 1,
    });
    await Bun.write(
      join(detail, "worldgen.json"),
      JSON.stringify({ sites: true, readyNs: [1, 1, 1, 1], batchNs: [2, 2, 2, 2] }),
    );
    const structural = await invoke([
      "./dev",
      "benchmark",
      "suite",
      "worldgen",
      "structures",
      detail,
      "--area",
      "2",
    ]);
    const output = structural.split("\n")[0];
    expect(output).toContain("worldgen-structures-");
    await rm(output, { recursive: true });
    expect(structural).toContain("| 10065, 9993 | 0 | 1 | 1 | 1 |");
    expect(structural).toContain("| trees:oak | — | — | — | — | — | 1 |");
    await expect(
      invoke(["./dev", "benchmark", "suite", "worldgen", "samples", detail]),
    ).rejects.toThrow("ExecutionSample");
    const report = await query("test:selector", detail, detail);
    expect(report.match(/\| test:selector \| 4 \| 3 \| — \|/g)).toHaveLength(2);
    expect(report).toContain("| trees | 3 | 2 | 16 |");
    const oak = report.match(/\| trees:oak \| 2 \| 1 \| 10 \| ([\d.]+) \| ([\d.]+) \|/)!;
    expect(Number(oak[2])).toBeGreaterThan(0);
    expect(oak[2]).toBe(oak[1]);
    expect(report).toContain("| structure_pack:tree | 1 | 1 | — |");
    expect(await query("structure", detail)).toMatch(
      /\| trees:oak \| 1 \| — \| 4 \| [\d.]+ \| — \|/,
    );
    await expect(query("selector", detail)).rejects.toThrow("未命中 selector");
    await expect(query("structure", empty)).rejects.toThrow("没有放置事件");
    await expect(query("structure", root)).rejects.toThrow("缺少 generation.jfr");
    expect((await stat(file)).mtimeMs).toBe(before.mtimeMs);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 20000);
