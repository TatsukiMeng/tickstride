import type { Reading, Summary } from "@results/model";
import { amount, percent, workload } from "@results/metrics";
import { axisMax } from "../model/measure";

export function barScale(m: Reading, compact: boolean, scale?: number) {
  const max = scale ?? axisMax(Math.max(m.before ?? 0, m.after));
  const ticks = compact ? [] : max % 4 === 0 && max >= 4 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1];
  return {
    ticks: ticks.map((p) => ({
      position: p * 100 + "%",
      label: Number((p * max).toPrecision(5)) + (p === 1 ? m.unit : ""),
    })),
    bars: [m.before, m.after].map((value) => ({
      width: ((value ?? 0) / max) * 100 + "%",
      label: amount(value, m.unit),
    })),
  };
}
export function overviewLabel(set: Summary, m: Reading) {
  const n = m.difference;
  if (n === undefined) return "单侧实测";
  if (!n) return m.unit === "次" ? "次数相同" : "耗时相同";
  const subject =
    set.kind === "generation" ? "每轮平均" : set.kind === "queries" ? "每批" : m.label;
  return (
    subject +
    (n < 0 ? "减少 " : "增加 ") +
    amount(Math.abs(n), m.unit) +
    (m.percent === undefined ? "" : "（" + percent(m.percent) + "）")
  );
}
export function metricOptions(set: Summary, values: Reading[]) {
  const w = workload(set);
  return values.map((r) => ({
    value: r.id,
    label:
      r.label +
      (set.kind === "generation" ? " · " + (r.id === "full" ? w.total : w.center) + " 个区块" : ""),
  }));
}
