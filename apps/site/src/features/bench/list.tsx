import { useMemo } from "react";
import { ArrowUpRight, Pin, PinOff } from "lucide-react";
import {
  useTable,
  tableFeatures,
  columnFilteringFeature,
  rowSortingFeature,
  createFilteredRowModel,
  createSortedRowModel,
  sortFn_basic,
} from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Empty, EmptyHeader, EmptyContent, EmptyTitle } from "@/components/ui/empty";
import { Links } from "@/components/navigation";
import { useFilters, withParams } from "@/lib/site";
import { runPath } from "@/lib/content";
import { workload } from "@results/metrics";
import type { Summary } from "@results/model";
import { Change, host } from "./common";
import { Bars, MetricPicker } from "./plots";
import { metricFor, axisMax, loaderName, packName, reference, sampleCount } from "./measure";
import { attributes, accepts, filterFrom, toggleItem, clearFilters, type Filter } from "./filters";
import { FilterPanel } from "./filter-panel";

const features = tableFeatures({
  columnFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic },
});
function Group({ set, filter }: { set: Summary; filter: Filter }) {
  const { params, update } = useFilters();
  const original =
    !!params.forge &&
    set.artifactType === "mod" &&
    !set.pack &&
    set.rows.some((r) => r.optimizers.length === 0);
  const data = useMemo(
    () =>
      set.rows.map((row) => {
        const m = metricFor(row, params.metric);
        return { row, attrs: attributes(set, row), m: original ? reference(set, m) : m };
      }),
    [set, params.metric, original],
  );
  const sort = String(params.sort ?? "");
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
  const rank = (id: string) => (pins.includes(key(id)) ? pins.indexOf(key(id)) : 2);
  if (!rows.length) return null;
  const max = axisMax(Math.max(...rows.flatMap(({ m }) => [m.before ?? 0, m.after])));
  const labels: Summary["comparison"] = original ? ["纯 Forge", "整套组合"] : set.comparison;
  return (
    <section className="group-list">
      <div className="group-info">
        <h3>
          {packName(set)} · {loaderName(set)}
        </h3>
        <span>{sampleCount(rows[0].row)}</span>
      </div>
      <p className="subtle">
        {host(set.environments[rows[0].row.environmentId])} · {set.date}
        {set.artifactType === "experiment"
          ? " · 仅供实验"
          : rows[0].row.artifact
            ? " · Tickstride " + rows[0].row.artifact
            : ""}
      </p>
      <div className="combo-head">
        <span>{original ? "整套组合与纯 Forge 相比" : set.pack ? "整合包" : "原有优化模组"}</span>
        <div className="stage-legend">
          <span>
            <i /> {labels[0]}
          </span>
          <span>
            <i /> {labels[1]}
          </span>
        </div>
        <span>耗时变化</span>
      </div>
      {rows
        .toSorted((a, b) => rank(a.row.id) - rank(b.row.id))
        .map(({ row, m }) => {
          const pinned = pins.includes(key(row.id));
          return (
            <div key={row.id} className={pinned ? "combo is-pinned" : "combo"}>
              <Links
                path={withParams(runPath(set), {
                  ...params,
                  row: row.id,
                  metric: m.id,
                })}
              >
                <span>
                  {row.label} <ArrowUpRight />
                </span>
                <Bars m={m} labels={labels} compact scale={max} />
                <Change m={m} />
              </Links>
              <Button
                size="icon"
                variant="ghost"
                aria-pressed={pinned}
                aria-label={(pinned ? "取消固定 " : "固定 ") + row.label}
                onClick={() =>
                  void update({
                    pin: toggleItem(pins, key(row.id)).slice(-2).join(",") || undefined,
                  })
                }
              >
                {pinned ? <PinOff /> : <Pin />}
              </Button>
            </div>
          );
        })}
    </section>
  );
}
export function Combinations({ sets }: { sets: Summary[] }) {
  const { params, update } = useFilters();
  const filter = filterFrom(params);
  const entries = sets.flatMap((s) =>
    [...s.rows, ...(s.failures ?? [])].map((r) => attributes(s, r)),
  );
  const failed = sets.flatMap((s) =>
    (s.failures ?? [])
      .filter((f) => accepts(attributes(s, f), filter))
      .map((f) => ({ set: s, issue: f })),
  );
  const matches = entries.filter((a) => accepts(a, filter));
  const first = sets[0];
  const m = metricFor(first.rows[0], params.metric);
  const correct = sets.some(
    (s) =>
      s.artifactType === "mod" &&
      !s.pack &&
      s.rows.some((r) => r.optimizers.length === 0) &&
      s.rows.length > 1,
  );
  return (
    <section className="combinations">
      <div className="section-title">
        <h2>
          {first.kind === "generation"
            ? workload(first).total + " 个新区块的生成耗时"
            : first.title}
        </h2>
        <span className="subtle">
          {matches.length} / {entries.length} 组
        </span>
      </div>
      <MetricPicker
        m={m}
        set={first}
        values={first.rows[0].readings}
        onChange={(id) => void update({ metric: id })}
      />
      <div className="combo-tools">
        <FilterPanel entries={entries} />
        <div className="sort-tools">
          {correct && (
            <Field orientation="horizontal">
              <FieldLabel>
                <Checkbox
                  checked={!!params.forge}
                  onCheckedChange={(checked) => void update({ forge: checked ? 1 : undefined })}
                />
                与纯 Forge 比较
              </FieldLabel>
            </Field>
          )}
          <NativeSelect
            aria-label="排序方式"
            value={String(params.sort ?? "")}
            onChange={(e) => void update({ sort: e.target.value || undefined })}
          >
            <NativeSelectOption value="">默认顺序</NativeSelectOption>
            <NativeSelectOption value="time">用时从短到长</NativeSelectOption>
            <NativeSelectOption value="-time">用时从长到短</NativeSelectOption>
            <NativeSelectOption value="delta">耗时降幅优先</NativeSelectOption>
            <NativeSelectOption value="-delta">耗时增幅优先</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>
      {matches.length ? (
        sets.map((s) => <Group set={s} key={s.id} filter={filter} />)
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>
              {filter.mods.length === 2 && filter.match !== "any"
                ? "没有同时安装这两款模组的测试记录。"
                : "没有符合筛选条件的测试记录。"}
            </EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            {filter.mods.length > 1 && filter.match !== "any" && (
              <Button onClick={() => void update({ match: "any" })}>分别查看</Button>
            )}
            <Button variant="outline" onClick={() => void update(clearFilters)}>
              清空筛选
            </Button>
          </EmptyContent>
        </Empty>
      )}
      {failed.length > 0 && (
        <section className="incompatibilities">
          <h3>未完成的组合</h3>
          {failed.map(({ set, issue }) => (
            <div key={set.id + "~" + issue.id}>
              <strong>
                {issue.label} · {loaderName(set)}
              </strong>
              <p>{issue.trigger}</p>
              <p>{issue.resolution}</p>
            </div>
          ))}
        </section>
      )}
    </section>
  );
}
