import type { Detail, Reading, Summary } from "@results/model";
import { componentPath } from "@/shared/model/content";
import worldgen from "@content/worldgen.json";
import { areaCoverage, placementMetrics, queryCounts } from "@results/metrics";
import { axisMax } from "./measure";

export type BreakdownProps = { set: Summary; detail: Detail; metric: Reading };

export function areaReadings({ set, detail, metric }: BreakdownProps) {
  return set.input.areas!.map((a, index) => ({
    number: index + 1,
    label: a.label ?? "区域 " + (index + 1),
    position: a.x + ", " + a.z,
    reading: detail.areas[index].find((x) => x.id === metric.id)!,
  }));
}

const labels: Record<string, string> = worldgen.stages;
export function stageReadings(detail: Detail, stat: string) {
  const sorted = Object.keys(labels).flatMap((id) => detail.stages.filter((s) => s.id === id));
  const extra = detail.stages.filter((s) => !(s.id in labels));
  const metrics =
    sorted.find((s) => s.metrics.some((m) => m.id === "coveredNs"))?.metrics ??
    sorted[0]?.metrics ??
    [];
  const choice =
    metrics.find((m) => m.id === stat) ?? metrics.find((m) => m.id === "coveredNs") ?? metrics[0];
  const rows = sorted.flatMap((s) => {
    const m = s.metrics.find((v) => v.id === choice?.id);
    if (!m) return [];
    const links = worldgen.components
      .filter((c) => c.stage === s.id || (s.id === "minecraft:noise" && c.id === "aquifer"))
      .map((c) => ({ title: c.title, path: componentPath(c.id) }));
    return [
      {
        id: s.id.replace("minecraft:", ""),
        key: s.id,
        label: labels[s.id],
        reading: m,
        readings: [s.count, ...s.metrics],
        links,
      },
    ];
  });
  const scale = axisMax(
    Math.max(0, ...rows.flatMap(({ reading }) => [reading.before ?? 0, reading.after])),
  );
  const options = metrics.map((m) => ({ label: m.label, value: m.id }));
  const queue = extra.flatMap((s) =>
    s.metrics.filter((m) => m.id === "p50Ns").map((m) => ({ ...m, id: s.id, label: s.id })),
  );
  return { rows, extra, queue, choice, scale, options };
}

export function areaContext(detail: Detail, index: number) {
  const series = detail.row.recording;
  if (!series) return;
  const counts = queryCounts(series, index);
  const placements = placementMetrics(series, index);
  const measurements = [
    "minecraft:structure_starts",
    "minecraft:biomes",
    "minecraft:noise",
    "minecraft:surface",
    "minecraft:features",
  ].flatMap((id) => areaCoverage(series, index, id, labels[id]) ?? []);
  if (placements) measurements.push(placements.time);
  const note =
    counts &&
    (series.baseline ? "对照组" : "该组") +
      "每轮平均查询高度 " +
      format(counts.heights) +
      " 次，读取整列 " +
      format(counts.columns) +
      " 次，涉及 " +
      format(counts.distinctColumns) +
      " 个不同的整列坐标。" +
      (counts.columnCells === undefined
        ? ""
        : "这些坐标分布在 " + format(counts.columnCells) + " 个 4×4 水平单元内。");
  return { note, measurements, placements: placements?.count };
}

const format = (n: number) => n.toLocaleString("zh-CN", { maximumFractionDigits: 1 });

// 比较对象按原包的整列查询量确定，切换计时终点时保持不变。
export function areaContrast({ set, detail, metric }: BreakdownProps) {
  const recorded = detail.row.recording;
  if (!recorded?.baseline) return;
  const areas = areaReadings({ set, detail, metric })
    .flatMap((area, i) => {
      const queries = queryCounts(recorded, i);
      return queries ? [{ ...area, columns: queries.columns }] : [];
    })
    .toSorted((a, b) => b.columns - a.columns);
  if (areas.length !== detail.areas.length || areas.length < 2) return;
  const first = areas[0],
    last = areas[areas.length - 1];
  if (first.columns === last.columns) return;
  return [first, last].map((a) => {
    const i = a.number - 1;
    const placement = placementMetrics(recorded, i);
    const start = areaCoverage(recorded, i, "minecraft:structure_starts", "结构选址");
    return {
      label: a.label,
      count: format(a.columns),
      reading: a.reading,
      calls: placement?.count.before === undefined ? undefined : format(placement.count.before),
      start,
      placement: placement?.time,
    };
  });
}
