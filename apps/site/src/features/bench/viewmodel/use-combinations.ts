import { useMemo } from "react";
import {
  useTable,
  tableFeatures,
  columnFilteringFeature,
  rowSortingFeature,
  createFilteredRowModel,
  createSortedRowModel,
  sortFn_basic,
} from "@tanstack/react-table";
import type { Summary } from "@results/model";
import worldgen from "@content/worldgen.json";
import { workload } from "@results/metrics";
import { withParams } from "@/shared/model/url";
import { useFilters } from "@/shared/viewmodel/use-location";
import { runPath } from "@/shared/model/content";
import { accepts, filterFrom, clearFilters, type Filter } from "../model/filters";
import {
  groupData,
  matchingSets,
  hasReference,
  pinRank,
  pinRows,
  selectedSort,
} from "../model/combinations";
import { metricFor, axisMax, loaderName, packName, host, sampleCount } from "../model/measure";

const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic },
});
export function useGroup(set: Summary, filter: Filter) {
  const { params, update } = useFilters();
  const original = !!params.forge && hasReference(set);
  const data = useMemo(
    () => groupData(set, params.metric, original),
    [set, params.metric, original],
  );
  const sort = selectedSort(params.sort);
  const table = useTable({
    features,
    data,
    columns: [
      {
        id: "filters",
        accessorKey: "attrs",
        filterFn: (row, _id, query: Filter) => accepts(row.original.attrs, query),
      },
      { id: "time", accessorFn: (item) => item.m.after, sortFn: "basic" },
      {
        id: "delta",
        accessorFn: (item) => item.m.percent,
        sortFn: "basic",
        sortUndefined: "last",
      },
    ],
    state: {
      columnFilters: [{ id: "filters", value: filter }],
      sorting: sort
        ? [{ id: sort.endsWith("time") ? "time" : "delta", desc: sort.startsWith("-") }]
        : [],
    },
  });
  const pins = String(params.pin ?? "")
    .split(",")
    .filter(Boolean);
  const rows = table.getRowModel().rows.map((r) => r.original);
  const key = (rowId: string) => set.id + "~" + rowId;
  if (!rows.length) return;
  const max = axisMax(Math.max(...rows.flatMap(({ m }) => [m.before ?? 0, m.after])));
  const labels: Summary["comparison"] = original ? ["纯 Forge", "整套组合"] : set.comparison;
  const first = rows[0].row;
  const uniform = rows.every(({ row }) => sampleCount(row) === sampleCount(first));
  return {
    max,
    labels,
    title: packName(set) + " · " + loaderName(set),
    sample: uniform ? sampleCount(first) : undefined,
    subtitle: [
      host(set.environments[first.environmentId]),
      set.date,
      first.artifact && "Tickstride " + first.artifact,
    ]
      .filter(Boolean)
      .join(" · "),
    column: original ? "整套组合与纯 Forge 相比" : set.pack ? "整合包" : "原有优化模组",
    rows: rows
      .toSorted((a, b) => pinRank(pins, key(a.row.id)) - pinRank(pins, key(b.row.id)))
      .map(({ row, m }) => ({
        id: row.id,
        label: row.label,
        m,
        pinned: pins.includes(key(row.id)),
        path: withParams(runPath(set), { ...params, row: row.id, metric: m.id }),
        sample: uniform ? undefined : sampleCount(row),
        toggle: () => update({ pin: pinRows(pins, key(row.id)).join(",") || undefined }),
      })),
  };
}

export function useCombinations(sets: Summary[]) {
  const { params, update } = useFilters();
  const filter = filterFrom(params);
  const first = sets[0];
  return {
    ...matchingSets(sets, filter),
    first,
    context: first.scenario === "sites" ? worldgen.context.sites : first.selection,
    filter,
    metric: metricFor(first.rows[0], params.metric),
    values: first.rows[0].readings,
    title:
      first.kind === "generation" ? workload(first).total + " 个新区块的生成耗时" : first.title,
    sort: selectedSort(params.sort),
    original: !!params.forge,
    selectMetric: (metric: string) => update({ metric }),
    selectSort: (sort: string) => update({ sort: sort || undefined }),
    compare: (checked: boolean) => update({ forge: checked ? 1 : undefined }),
    clear: () => update(clearFilters),
    any: () => update({ match: "any" }),
    canSplit: filter.mods.length > 1 && filter.match !== "any",
    empty:
      filter.mods.length === 2 && filter.match !== "any"
        ? "没有同时安装这两款模组的测试记录。"
        : "没有符合筛选条件的测试记录。",
  };
}
