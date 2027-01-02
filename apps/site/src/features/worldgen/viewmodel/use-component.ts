import { articlePath, repo, runPath, resolveArticle } from "@/shared/model/content";
import { articles } from "@/shared/model/catalog";
import { withParams } from "@/shared/model/url";
import { useFilters, useTarget } from "@/shared/viewmodel/use-location";
import { useFile } from "@/shared/viewmodel/use-file";
import { queries, workload } from "@results/metrics";
import type { Detail, Summary } from "@results/model";
import { queryLabel, loaderName, sampleCount } from "@/features/bench/model/measure";
import { choices, localReadings, type Component, type ComparisonOption } from "../model/components";

export function useComponentPage(item: Component, sets: Summary[]) {
  const target = useTarget();
  const { options, scenarios } = choices(sets, item, target);
  const source = articles.find((a) => a.component === item.id);
  const option = source && resolveArticle(source, target);
  const related = option
    ? { path: articlePath(target, option.slug), label: option.title + "设置" }
    : undefined;
  const groups = scenarios.map((set) => ({
    set,
    path: runPath(set),
    title: (set.pack ? "整合包实测" : "整批生成") + " · " + workload(set).total + " 个新区块",
    description: [
      "Tickstride " + set.rows[0].artifact,
      loaderName(set),
      sampleCount(set.rows[0]),
      "三个组件同时开启",
    ].join(" · "),
  }));
  return { options, groups, related, reference: repo + "/blob/main/" + item.reference };
}

export function useComponentResult(item: Component, options: ComparisonOption[]) {
  const { params, update } = useFilters();
  const { set, row } =
    options.find((x) => x.set.id === params.set && x.row.id === params.row) ?? options[0];
  const detail = useFile<Detail>(row.detailUrl);
  const { values, m } = localReadings(row, item, params.metric);
  const work = queries[m.label]?.work;
  const selector = options.map((x) => ({
    value: x.set.id + "~" + x.row.id,
    label: [x.row.label, x.row.artifact, x.set.date].filter(Boolean).join(" · "),
  }));
  function choose(value: string) {
    const [id, key] = value.split("~");
    void update({ set: id, row: key });
  }
  return {
    set,
    row,
    m,
    values,
    detail,
    work,
    selector,
    choose,
    selected: set.id + "~" + row.id,
    sample: sampleCount(row),
    queryModes: values.map((r) => ({ value: r.id, label: queryLabel(r.id) })),
    version: ["Minecraft " + set.game, loaderName(set), set.date].join(" · "),
    hardware: !!params.env,
    method: !!params.method,
    source: repo + "/blob/main/" + set.source,
    record: withParams(runPath(set), { row: row.id, metric: m.id }),
    showMethod: (open: boolean) => update({ method: open ? 1 : undefined }),
    selectMetric: (metric: unknown) => update({ metric: String(metric) }),
  };
}
export type ComponentResult = ReturnType<typeof useComponentResult>;
