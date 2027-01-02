import {
  areaCoverage,
  placementMetrics,
  queryCounts,
  percent,
  sampleValue,
} from "../../../tools/results/metrics";
import type { Detail, Reading, Summary } from "../../../tools/results/model";
import { section } from "../../../tools/results/readme";
import { componentPath } from "../src/shared/model/content";
import worldgen from "../content/worldgen.json";

const both = (a: number, b: number) => a.toFixed(3) + " / " + b.toFixed(3);
const pair = (m: Reading) => both(m.before!, m.after);
const table = (head: string[], rows: string[][]) =>
  [head, head.map((_, i) => (i ? "---:" : "---")), ...rows]
    .map((cells) => "| " + cells.join(" | ") + " |")
    .join("\n");

function rounds(detail: Detail, m: Reading) {
  const { baseline, candidate } = detail.row;
  return candidate.runs.map((r, i) => both(sampleValue(baseline!.runs[i], m)!, sampleValue(r, m)!));
}

export function componentTable(set: Summary, origin: string) {
  const row = set.rows[0];
  const components = worldgen.components.filter((item) => item.queries);
  const links = components.map((item) => {
    const values = row.readings.filter((m) => item.queries?.includes(m.id));
    const name = "[" + item.title + "](" + origin + componentPath(item.id) + ")";
    return [name, values.map((m) => m.label + " " + percent(m.percent)).join(" · ")];
  });
  return [
    "Tickstride `" +
      row.artifact +
      "` · Forge " +
      set.loaderVersion +
      " · 每侧 " +
      row.count +
      " 轮均值",
    "",
    "| 组件 | 各项查询的耗时变化 |",
    "| --- | --- |",
    ...links.map((cells) => "| " + cells.join(" | ") + " |"),
  ].join("\n");
}

export function queryReport(text: string, set: Summary, detail: Detail) {
  const row = set.rows[0];
  return section(
    text,
    "site:queries",
    table(
      ["查询", ...detail.row.order.map((_, i) => "第 " + (i + 1) + " 对"), "均值", "耗时变化"],
      row.readings.map((m) => [m.label, ...rounds(detail, m), pair(m), percent(m.percent)]),
    ),
  );
}

type Regions = { set: Summary; detail: Detail };
const formatCount = (value?: number) =>
  value === undefined ? "—" : String(Number(value.toFixed(1)));

export function regionReport(text: string, { set, detail }: Regions) {
  const series = detail.row.recording;
  return section(
    text,
    "site:regions",
    table(
      ["批次起点（区块 X, Z）", "场景", "高度查询", "整列查询", "整列不同坐标", "4×4 水平单元"],
      set.input.areas!.map((a, i) => {
        const q = series && queryCounts(series, i);
        return [
          a.x + ", " + a.z,
          a.label ?? "区域 " + (i + 1),
          formatCount(q?.heights),
          formatCount(q?.columns),
          formatCount(q?.distinctColumns),
          formatCount(q?.columnCells),
        ];
      }),
    ),
  );
}

export function sitesReport(
  text: string,
  sets: Summary[],
  read: (url: string) => Detail,
  regions: Regions,
) {
  const all = sets.flatMap((s) => s.rows.map((row) => ({ row, detail: read(row.detailUrl) })));
  const matrix = all.map(({ row }) => [
    row.label,
    ...["ready", "full"].flatMap((id) => {
      const m = row.readings.find((r) => r.id === id)!;
      return [pair(m), percent(m.percent)];
    }),
  ]);
  const headers = (first: string) => [first, "中心就绪", "耗时变化", "全部生成", "耗时变化"];
  text = section(text, "site:matrix", table(headers("原组合"), matrix));
  const count = Math.max(...all.map(({ row }) => row.count));
  text = section(
    text,
    "site:rounds",
    table(
      ["原组合", ...Array.from({ length: count }, (_, i) => "第 " + (i + 1) + " 轮"), "加装后更快"],
      all.map(({ row, detail }) => {
        const m = row.readings[0];
        return [
          row.label,
          ...rounds(detail, m),
          ...Array(count - row.count).fill("—"),
          m.lowerCount === undefined ? "单次实测" : m.lowerCount + " / " + row.count + " 轮",
        ];
      }),
    ),
  );
  const { set: pack, detail: packData } = regions;
  const group = (set: Summary) => all.find(({ row }) => row === set.rows[0])!.detail;
  text = section(
    text,
    "site:areas",
    table(
      headers("场景"),
      packData.areas.map(([full, ready], i) => {
        const a = pack.input.areas![i];
        return [
          a.label + " (" + a.x + ", " + a.z + ")",
          pair(ready),
          percent(ready.percent),
          pair(full),
          percent(full.percent),
        ];
      }),
    ),
  );
  const recording = packData.row.recording;
  text = section(
    text,
    "site:work",
    table(
      [
        "场景",
        "高度查询",
        "整列查询",
        "整列坐标数",
        "选址（秒）",
        "装饰（秒）",
        "结构放置次数",
        "其中结构放置（秒）",
      ],
      pack.input.areas!.map((a, i) => {
        const counts = recording && queryCounts(recording, i);
        const placement = recording && placementMetrics(recording, i);
        const coverage = (key: string) => {
          const m = recording && areaCoverage(recording, i, "minecraft:" + key, key);
          return m?.before === undefined ? "—" : pair(m);
        };
        return [
          a.label!,
          formatCount(counts?.heights),
          formatCount(counts?.columns),
          formatCount(counts?.distinctColumns),
          coverage("structure_starts"),
          coverage("features"),
          formatCount(placement?.count.before),
          placement?.time.before === undefined ? "—" : pair(placement.time),
        ];
      }),
    ),
  );
  const forge = group(sets[0]);
  return section(
    text,
    "site:stages",
    table(
      ["阶段", "纯 Forge", "《落幕曲》"],
      Object.entries(worldgen.stages).map(([id, label]) => [
        label,
        ...[forge, packData].map((d) => {
          const covered = d.stages
            .find((s) => s.id === id)
            ?.metrics.find((m) => m.id === "coveredNs");
          return covered ? both(covered.before! / 1000, covered.after / 1000) : "—";
        }),
      ]),
    ),
  );
}
