import { expect, test } from "bun:test";
import { measure, summary } from "./ticks";

const data = {
  startNs: [0, 50000000, 110000000, 150000000],
  durationNs: [50000000, 1000000, 51000000, 2000000],
  lastTick: 14,
  initialGameTime: 20,
  mods: {},
};
test("按最近秩计算耗时，间隔只覆盖相邻起点", () => {
  const r = measure(data, 4, 10);
  expect(r.mspt).toEqual({ mean: 26, p50: 2, p95: 51, p99: 51, max: 51 });
  expect(r.interval).toEqual({ mean: 50, p50: 50, p95: 60, p99: 60, max: 60 });
  expect(r.over50).toBe(1);
  expect(data.durationNs[0]).toBe(50000000);
});
test("预热数量或样本不足时拒绝整轮汇总", () => {
  expect(() => measure(data, 4, 9)).toThrow("窗口不完整");
  expect(() => measure({ ...data, startNs: [0] }, 4, 10)).toThrow("窗口不完整");
});
test("交替先后顺序不改变基线和候选的归属", () => {
  const r = measure(data, 4, 10);
  const report = summary(
    [
      { round: 1, group: "baseline", ...r },
      { round: 1, group: "candidate", ...r, over50: 3 },
      { round: 2, group: "candidate", ...r, over50: 5 },
      { round: 2, group: "baseline", ...r },
    ],
    10,
  );
  expect(report).toContain("1.000 [1.000, 1.000] | 4.000 [3.000, 5.000] | 3.000");
});
