import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diffReport, snapshotInputs } from "./diff";

test("离线核对只使用相同世界和模组版本的诊断快照", async () => {
  const root = await mkdtemp(join(tmpdir(), "tickstride-diff-"));
  const candidate = join(root, "candidate"),
    base = join(root, "base"),
    repeat = join(root, "repeat");
  const write = (dir: string, changes = {}) =>
    Bun.write(
      join(dir, "worldgen.json"),
      JSON.stringify({ seed: 42, mods: { forge: "47.4.32", minecraft: "1.20.1" }, ...changes }),
    );
  try {
    await write(candidate);
    await write(base, { seed: "42", amplified: false });
    await write(repeat, { mods: { minecraft: "1.20.1", forge: "47.4.32" } });
    const args = [candidate, base, repeat];
    const input = await snapshotInputs([...args, base]);
    expect(input.baselines).toEqual([base, repeat]);
    await expect(snapshotInputs([candidate])).rejects.toThrow("用法");
    await expect(snapshotInputs([...args, candidate])).rejects.toThrow("包含候选");
    await write(repeat, { sites: true });
    await expect(snapshotInputs(args)).rejects.toThrow("区域");
    await write(repeat, { seed: 43 });
    await expect(snapshotInputs(args)).rejects.toThrow("种子");
    await write(repeat, { amplified: true });
    await expect(snapshotInputs(args)).rejects.toThrow("世界类型");
    await write(repeat, { mods: { forge: "47.4.0", minecraft: "1.20.1" } });
    await expect(snapshotInputs(args)).rejects.toThrow("模组版本");
    await write(repeat, { timing: true });
    await expect(snapshotInputs(args)).rejects.toThrow("纯计时");
    await write(candidate, { timing: true });
    await expect(snapshotInputs([candidate, base])).rejects.toThrow("纯计时");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("报告只列共同采集的字段，分开复现、基准固定与基准波动的位置", () => {
  const input = {
    candidate: "a",
    baselines: ["b", "c"],
    seed: "42",
    amplified: false,
    sites: false,
  };
  const result = {
    chunks: 144,
    differences: 20,
    remaining: 7,
    variable: 2,
    fields: { blocks: { checked: 144, changed: 5 }, biomes: { checked: 144, changed: 0 } },
  };
  const report = diffReport(input, result);
  expect(report).toContain("| blocks | 144 | 5 |");
  expect(report).toContain("| biomes | 144 | 0 |");
  expect(report).not.toContain("noise");
  expect(report).toContain("复现 13 处，剩余 7 处");
  expect(report).toContain("固定的有 5 处，基准也有变化的有 2 处");
  expect(diffReport({ ...input, baselines: ["b"] }, result)).not.toContain("重复基准");
});
