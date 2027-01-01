import { expect, test } from "bun:test";
import { worldgenReport } from "./worldgen-report";

const run = {
  seed: 42,
  mode: "surface",
  batchNs: [2e9, 4e9],
  readyNs: [1e9, 2e9],
  mods: { forge: "47.4.32" },
  differences: { blocks: 2, "block:stone -> air": 7, "block:air -> water": 2, structures: 1 },
};

test("按批次分别汇总目标就绪和外围完成", () => {
  const report = worldgenReport(run, "阶段表", false, false);
  expect(report).toContain("可 Tick 合计 3.000 s，含外围 FULL 合计 6.000 s");
  expect(report).toContain("| 2 | 2.000 | 4.000 |");
  expect(report).not.toContain("方块状态有");
});
test("分开统计方块位置、区块与可选的地表快照", () => {
  const report = worldgenReport(run, "阶段表", true, true);
  expect(report).toContain("方块状态有 9 处差异");
  expect(report).toContain("- blocks 2");
  expect(report).toContain("- structures 1");
  expect(report).toContain("- surface 0");
  expect(worldgenReport(run, "阶段表", true, false)).not.toContain("- surface 0");
});

test("将雕刻差异与地表、最终区块分开报告", () => {
  const carved = { ...run, mode: "split", differences: { carvers: 3, blocks: 1 } };
  const report = worldgenReport(carved, "阶段表", true, true, true);
  expect(report).toContain("- surface 0\n- carvers 3\n- blocks 1");
  expect(worldgenReport(run, "阶段表", true, true)).not.toContain("- carvers");
});
