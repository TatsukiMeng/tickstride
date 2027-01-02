import type { Dataset, Detail, Metric, Reading, Row, Run, Stage } from "./model";
import { change, median } from "./stats";
import queryTypes from "../../scenarios/worldgen/queries.json";

export const queries: Record<string, { id: string; work: string }> = queryTypes;

export function compare(metric: Metric, a: number | undefined, b: number): Reading {
  return {
    ...metric,
    before: a,
    after: b,
    difference: a === undefined ? undefined : b - a,
    percent: a ? change(a, b) : undefined,
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mid = (values: number[], divisor: number) =>
  values.length ? median(values) / divisor : undefined;
function pair(row: Row, metric: Metric, read: (run: Run) => number | undefined, divisor = 1) {
  const values = (runs: Run[]) => runs.map(read).filter((v) => v !== undefined);
  const a = values(row.baseline?.runs ?? []),
    b = values(row.candidate.runs);
  const aggregate = (xs: number[]) =>
    metric.id.startsWith("idle.") && xs.length ? sum(xs) / xs.length : mid(xs, divisor);
  return b.length ? [compare(metric, aggregate(a), aggregate(b)!)] : [];
}

export function workload(set: Pick<Dataset, "input">) {
  const { areas = [], side = 0, border = 0 } = set.input;
  return {
    total: areas.length * (side + border * 2) ** 2,
    center: areas.length * side ** 2,
    perArea: (side + border * 2) ** 2,
  };
}
export function durationMetrics(row: Row, area?: number) {
  const read = (key: "batchNs" | "readyNs") => (run: Run) => {
    const xs = run[key];
    return xs && (area === undefined ? sum(xs) : xs[area]);
  };
  return [
    ...pair(row, { id: "full", label: "全部生成", unit: "秒" }, read("batchNs"), 1e9),
    ...pair(row, { id: "ready", label: "中心区域就绪", unit: "秒" }, read("readyNs"), 1e9),
  ];
}
export function readings(set: Dataset, row: Row): Reading[] {
  if (set.kind === "generation") return durationMetrics(row);
  if (set.kind === "queries")
    return Object.keys(row.candidate.runs[0].samples!).flatMap((key) =>
      pair(
        row,
        { id: queries[key]?.id ?? key, label: key, unit: "毫秒" },
        (run) => median(run.samples![key].ns),
        1e6,
      ),
    );
  const labels = {
    mspt: "每 Tick 平均耗时",
    p99: "每 Tick 耗时 P99",
    interval: "更新间隔",
    over50: "超过 50 毫秒的次数",
  };
  return (Object.keys(labels) as (keyof typeof labels)[]).flatMap((key) =>
    pair(
      row,
      { id: "idle." + key, label: labels[key], unit: key === "over50" ? "次" : "毫秒" },
      (run) => run.idle![key],
    ),
  );
}
export function details(set: Dataset, row: Row): Detail {
  const ids = new Set(row.candidate.runs.flatMap((r) => Object.keys(r.stages ?? {})));
  const stages = [...ids].map((id) => {
    const value = (key: keyof Stage, label: string, unit = "毫秒") =>
      pair(row, { id: key, label, unit }, (r) => r.stages?.[id]?.[key], unit === "毫秒" ? 1e6 : 1);
    return {
      id,
      count: value("count", "任务数", "次")[0],
      metrics: [
        ...value("p50Ns", "中位数"),
        ...value("p95Ns", "P95"),
        ...value("maxNs", "最长"),
        ...value("coveredNs", "实际覆盖时间"),
        ...value("sumNs", "任务累计耗时"),
        ...value("peak", "峰值并发", "项"),
      ],
    };
  });
  return { row, areas: set.input.areas?.map((_, i) => durationMetrics(row, i)) ?? [], stages };
}
export const percent = (n?: number) =>
  n === undefined ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(2) + "%";
export const amount = (n: number | undefined, unit: string) =>
  n === undefined
    ? "未测"
    : (unit === "次" || unit === "项" || unit === "纳秒" ? String(n) : n.toFixed(3)) + " " + unit;
