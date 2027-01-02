import type { Dataset, Detail, Metric, Reading, Row, Run, Series, Stage } from "./model";
import { change, mean, sum } from "./stats";
import queryTypes from "../../scenarios/worldgen/queries.json";

export const queries: Record<string, { id: string; work: string }> = queryTypes;

export function compare(metric: Metric, a: number | undefined, b: number): Reading {
  return {
    id: metric.id,
    label: metric.label,
    unit: metric.unit,
    higherIsBetter: metric.higherIsBetter,
    before: a,
    after: b,
    difference: a === undefined ? undefined : b - a,
    percent: a ? change(a, b) : undefined,
  };
}

export function sampleValue(run: Run, metric: Metric) {
  if (metric.id === "full" || metric.id === "ready") {
    const times = metric.id === "full" ? run.batchNs : run.readyNs;
    if (times) return sum(times) / 1e9;
  }
  if (run.idle) return run.idle[metric.id.slice(5) as keyof typeof run.idle];
  const sample = run.samples?.[metric.label];
  if (sample) return mean(sample.ns) / 1e6;
}

function pair(row: Series, metric: Metric, read: (run: Run) => number | undefined, divisor = 1) {
  const values = (runs: Run[]) => {
    const xs = runs.map(read);
    if (xs.every((v) => v !== undefined)) return xs;
  };
  const a = row.baseline && values(row.baseline.runs);
  const b = values(row.candidate.runs);
  if (!b?.length) return [];
  const result = compare(metric, a?.length ? mean(a) / divisor : undefined, mean(b) / divisor);
  if (a && a.length === b.length && a.length > 1)
    result.lowerCount = b.filter((n, i) => n < a[i]).length;
  return [result];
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
        (run) => mean(run.samples![key].ns),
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
export function areaCoverage(series: Series, index: number, id: string, label: string) {
  return pair(series, { id, label, unit: "秒" }, (r) => r.areaCoveredNs?.[id]?.[index], 1e9)[0];
}

export function placementMetrics(series: Series, index: number) {
  const count = pair(
    series,
    { id: "count", label: "结构放置调用", unit: "次" },
    (r) => r.structurePlacements?.[index]?.count,
  )[0];
  const time = pair(
    series,
    { id: "structurePlacement", label: "其中的结构放置", unit: "秒" },
    (r) => r.structurePlacements?.[index]?.coveredNs,
    1e9,
  )[0];
  if (count && time) return { count, time };
}

export function queryCounts(series: Series, index: number) {
  const runs = series.baseline?.runs ?? series.candidate.runs;
  const counts = runs.flatMap((r) => r.structureQueries?.[index] ?? []);
  if (counts.length !== runs.length) return;
  return {
    heights: mean(counts.map((item) => item.heights)),
    columns: mean(counts.map((item) => item.columns)),
    distinctColumns: mean(counts.map((item) => item.distinctColumns)),
    columnCells: counts.every((item) => item.columnCells !== undefined)
      ? mean(counts.map((item) => item.columnCells!))
      : undefined,
  };
}

export function details(set: Dataset, row: Row): Detail {
  const recording = row.recording ?? row;
  const ids = Object.keys(recording.candidate.runs[0].stages ?? {}).filter((id) =>
    recording.candidate.runs.every((r) => r.stages?.[id]),
  );
  const stages = ids.map((id) => {
    const value = (key: keyof Stage, label: string, unit = "毫秒") =>
      pair(
        recording,
        { id: key, label, unit },
        (r) => r.stages?.[id]?.[key],
        unit === "毫秒" ? 1e6 : 1,
      );
    return {
      id,
      count: value("count", "任务数", "次")[0],
      metrics: [
        ...value("p50Ns", "P50"),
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
    : (unit === "次" || unit === "项" || unit === "纳秒"
        ? String(Number(n.toFixed(3)))
        : n.toFixed(3)) +
      " " +
      unit;
