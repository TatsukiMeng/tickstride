import type { Detail, Reading, Summary, SummaryRow } from "@results/model";
import { amount } from "@results/metrics";
import { asset } from "@/shared/model/url";
import { packPath, repo, componentPath } from "@/shared/model/content";
import worldgen from "@content/worldgen.json";
import { loaderName } from "../model/measure";
import { roundReadings, range } from "../model/rounds";

export function roundDifferences(detail: Detail, m: Reading) {
  if (!detail.row.baseline || detail.row.candidate.runs.length < 2) return [];
  return roundReadings(detail, m).flatMap(({ id, label, difference }) => {
    if (difference === undefined) return [];
    const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
    return [{ id, label, delta: sign + amount(Math.abs(difference), m.unit) }];
  });
}

export function roundViewModel(set: Summary, detail: Detail, m: Reading) {
  const values = roundReadings(detail, m);
  const ranges = [];
  if (values.every((r) => r.before !== undefined))
    ranges.push(
      set.comparison[0] +
        " " +
        range(
          values.map((r) => r.before!),
          m.unit,
        ),
    );
  ranges.push(
    set.comparison[1] +
      " " +
      range(
        values.map((r) => r.after),
        m.unit,
      ),
  );
  return { values, description: ranges.join("，") };
}

export function methodViewModel(set: Summary, row: SummaryRow, detail: Detail) {
  const { baseline, candidate, mods, order } = detail.row;
  const runs = [...(baseline?.runs ?? []), ...candidate.runs];
  const tools = [
    ...new Set(
      runs.flatMap((r) =>
        r.toolRevision ? [r.toolRevision + (r.dirty ? "（含本地改动）" : "")] : [],
      ),
    ),
  ];
  const { input } = set;
  const facts = [
    ["测试日期", set.date],
    ["服务端", "Minecraft " + set.game + " · " + loaderName(set)],
    ["测试工具", tools.join("、")],
    [
      "阶段录制",
      detail.row.recording &&
        detail.row.recording.method + " 顺序为 " + detail.row.recording.order.join("、") + "。",
    ],
    ["世界", input.seed && input.world + " · 种子 " + input.seed],
    [
      "预热与测量",
      input.warmup + " · " + (input.measurement === "queries" ? "局部查询" : input.measurement),
    ],
    [
      "启动顺序",
      order.join("、") + "（A 为" + set.comparison[0] + "，B 为" + set.comparison[1] + "）",
    ],
  ];
  const settings = [baseline, candidate].flatMap((side, i) =>
    side ? [{ label: set.comparison[i], flags: side.settings }] : [],
  );
  const upstream = Object.entries(mods)
    .filter(([id]) => id !== "c2me" || !mods.c2meforge)
    .map(([id, v]) => (id === "c2meforge" ? "C2ME Forge" : id) + " " + v);
  const components =
    set.module === worldgen.id
      ? worldgen.components
          .filter((c) => (set.component ? c.id === set.component : !c.experimental))
          .map((c) => ({ title: c.title, path: componentPath(c.id) }))
      : [];
  return {
    facts: facts.filter(([, value]) => value),
    settings,
    upstream,
    components,
    artifact: row.artifact && repo + "/tree/" + row.artifact,
    pack: set.pack && packPath(set.pack),
    reference: repo + "/blob/main/" + set.source,
    downloads: [
      [row.csvUrl, "汇总 CSV"],
      [row.runsUrl, "逐轮 CSV"],
      [set.jsonUrl, "完整数据 JSON"],
    ].map(([path, label]) => ({ label, url: asset(path) })),
  };
}
