import { compare } from "@results/metrics";
import { median } from "@results/stats";
import type { Reading, Run, Summary, SummaryRow } from "@results/model";
export function metricFor(row: SummaryRow, id?: unknown) {
  return row.readings.find((m) => m.id === id) ?? row.readings[0];
}
export function axisMax(n: number) {
  if (n === 0) return 1;
  const step = 10 ** Math.floor(Math.log10(n));
  return ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v * step >= n) ?? 10) * step;
}
export function sampleCount(row: SummaryRow) {
  if (!row.baselineCount) return "实测 " + row.count + " 次";
  return row.baselineCount === row.count
    ? "各测 " + row.count + " 次"
    : row.baselineCount + " 次 / " + row.count + " 次";
}
export function sampleValue(run: Run, metric: Reading) {
  if (metric.id === "full" || metric.id === "ready") {
    const times = metric.id === "full" ? run.batchNs : run.readyNs;
    if (times) return times.reduce((v, t) => v + t, 0) / 1e9;
  }
  if (run.idle) return run.idle[metric.id.slice(5) as keyof typeof run.idle];
  const sample = run.samples?.[metric.label];
  if (sample) return median(sample.ns) / 1e6;
}
export function reference(set: Summary, reading: Reading) {
  const original = set.rows
    .find((r) => r.optimizers.length === 0)
    ?.readings.find((m) => m.id === reading.id);
  return compare(reading, original?.before, reading.after);
}
export const moduleName = (id: string) => ({ worldgen: "世界生成", idle: "空服" })[id] ?? id;
export function loaderName(set: Pick<Summary, "loader" | "loaderVersion">) {
  return (
    ({ forge: "Forge", fabric: "Fabric", neoforge: "NeoForge" }[set.loader] ?? set.loader) +
    " " +
    set.loaderVersion
  );
}
export const packName = (set: Pick<Summary, "pack">) =>
  set.pack ? "《" + set.pack.title + "》" + set.pack.version : "独立服务端";
// 同一行共用时间单位，避免亚微秒排队时间被显示成 0.000 毫秒。
export function tableReading(m: Reading): Reading {
  const max = Math.max(m.before ?? 0, m.after);
  if (m.unit !== "毫秒" || max === 0 || max >= 1) return m;
  const scale = max < 0.001 ? 1e6 : 1e3;
  const convert = (value: number) => Number((value * scale).toFixed(3));
  return {
    ...m,
    unit: scale === 1e6 ? "纳秒" : "微秒",
    before: m.before === undefined ? undefined : convert(m.before),
    after: convert(m.after),
    difference: m.difference === undefined ? undefined : convert(m.difference),
  };
}
export const queryLabel = (id: string) =>
  ({
    sparse: "分散",
    repeated: "重复",
    adjacent: "相邻",
    range: "范围",
    continuous: "连续",
    scattered: "离散",
    write: "写入",
    read: "读取",
    across: "跨区",
  })[id] ?? id;
