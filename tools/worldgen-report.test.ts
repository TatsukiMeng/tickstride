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
  const report = worldgenReport(run, "阶段表", false);
  expect(report).toContain("可 Tick 合计 3.000 s，含外围 FULL 合计 6.000 s");
  expect(report).toContain("| 2 | 2.000 | 4.000 |");
  expect(report).not.toContain("方块状态有");
});
test("分开统计方块位置、区块与可选的地表快照", () => {
  const report = worldgenReport(run, "阶段表", true, "surface");
  expect(report).toContain("方块状态有 9 处差异");
  expect(report).toContain("- blocks 2");
  expect(report).toContain("- structures 1");
  expect(report).toContain("- surface 0");
  expect(worldgenReport(run, "阶段表", true)).not.toContain("- surface 0");
});

test("将雕刻差异与地表、最终区块分开报告", () => {
  const carved = { ...run, mode: "split", differences: { carvers: 3, blocks: 1 } };
  const report = worldgenReport(carved, "阶段表", true, "carvers");
  expect(report).toContain("- surface 0\n- carvers 3\n- blocks 1");
  expect(worldgenReport(run, "阶段表", true, "surface")).not.toContain("- carvers");
});

test("区分逐点核对、实际短路和原版含水层", () => {
  const check = worldgenReport({ ...run, aquifer: "check", checkedAir: 123 }, "", false);
  expect(check).toContain("逐点核对含水层空气判定 123 次");
  expect(check).not.toContain("已启用含水层高空短路");
  const air = worldgenReport({ ...run, aquifer: "air" }, "", false);
  expect(air).toContain("已启用含水层高空短路");
  expect(air).not.toContain("逐点核对");
  expect(worldgenReport(run, "", false)).not.toContain("含水层");
});

test("放大世界按服务端实际加载的生成器标记", () => {
  expect(worldgenReport({ ...run, amplified: true }, "", false)).toContain("放大世界，种子 42");
  expect(worldgenReport(run, "", false)).not.toContain("放大世界");
});

test("噪声核对包含填充方块、高度图、流体后处理及后两段快照", () => {
  const filled = { ...run, differences: { noiseHeights: 2, noisePost: 5 } };
  const report = worldgenReport(filled, "", true, "noise");
  expect(report).toContain("- noise 0\n- noiseHeights 2\n- noisePost 5\n- surface 0\n- carvers 0");
  expect(worldgenReport(filled, "", true, "carvers")).not.toContain("- noise");
});

test("报告记录每轮启用的优化与逐次核对结果", () => {
  const experiments = ["tags", "逐次核对标签 12 次，命中 10 次"];
  expect(worldgenReport({ ...run, experiments }, "", false)).toContain(
    "实验项 tags，逐次核对标签 12 次，命中 10 次。",
  );
  expect(worldgenReport(run, "", false)).not.toContain("实验项");
});
