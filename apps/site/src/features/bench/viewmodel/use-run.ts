import type { Detail, Summary, SummaryRow } from "@results/model";
import { workload } from "@results/metrics";
import { runPath } from "@/shared/model/content";
import { withParams, type Params } from "@/shared/model/url";
import { useFilters } from "@/shared/viewmodel/use-location";
import { useFile } from "@/shared/viewmodel/use-file";
import { moduleName, metricFor, loaderName } from "../model/measure";

export function runViewModel(set: Summary, params: Params) {
  const row = params.row
    ? set.rows.find((r) => r.id === params.row)
    : set.rows.length === 1 && !set.failures?.length
      ? set.rows[0]
      : undefined;
  const list = {
    ...params,
    row: undefined,
    env: undefined,
    ref: undefined,
    batch: undefined,
    stage: undefined,
    stat: undefined,
    view: undefined,
    compare: undefined,
    otherRow: undefined,
  };
  const back = withParams(runPath(set), list);
  const module = withParams("/bench/" + set.module + "/", { ...list, scene: set.scenario });
  const crumbs: [string, string?][] = [
    ["性能实测", "/bench/"],
    [moduleName(set.module), module],
    [set.title, row && set.rows.length > 1 ? back : undefined],
  ];
  return { row, back, crumbs, missing: !!params.row && !row };
}
export function useRun(set: Summary) {
  const { params } = useFilters();
  return runViewModel(set, params);
}
export function useSingleRun(set: Summary, row: SummaryRow) {
  const { params, update } = useFilters();
  return {
    hardware: !!params.env,
    m: metricFor(row, params.metric),
    generation: set.kind === "generation",
    detail: useFile<Detail>(row.detailUrl),
    options: set.rows.map((r) => ({ value: r.id, label: r.label })),
    version: "Minecraft " + set.game + " · " + loaderName(set),
    perArea: workload(set).perArea,
    selectRow: (value: string) => update({ row: value }),
    selectMetric: (value: string) => update({ metric: value }),
  };
}
