import { ArrowUpRight, Pin, PinOff } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choice } from "@/shared/view/choice";
import { Field, FieldLabel } from "@/components/ui/field";
import { Empty, EmptyHeader, EmptyContent, EmptyTitle } from "@/components/ui/empty";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Links } from "@/shared/view/navigation";
import { Note, SectionTitle } from "@/shared/view/layout";
import type { Summary } from "@results/model";
import type { Filter } from "../../model/filters";
import { sortOptions } from "../../model/combinations";
import { useGroup, useCombinations } from "../../viewmodel/use-combinations";
import { Change } from "../charts/common";
import { Bars, Legend, MetricPicker } from "../charts/plots";
import { FilterPanel } from "./filter-panel";

const grid =
  "grid min-w-0 grid-cols-[minmax(0,1fr)_4.8em] items-center gap-2 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_5.5em] lg:gap-5 lg:grid-cols-[minmax(235px,1.1fr)_minmax(230px,1.45fr)_6em]";

function Group({ set, filter }: { set: Summary; filter: Filter }) {
  const vm = useGroup(set, filter);
  if (!vm) return null;
  return (
    <section className="mt-8">
      <SectionTitle>
        <h3>{vm.title}</h3>
        <small>{vm.sample}</small>
      </SectionTitle>
      <Note className="mt-1 mb-3">{vm.subtitle}</Note>
      <div className={cn(grid, "py-2.5 pr-10 text-sm text-muted-foreground")}>
        <span className="max-sm:hidden">{vm.column}</span>
        <Legend labels={vm.labels} />
        <span className="text-right">耗时变化</span>
      </div>
      <div className="divide-y border-y">
        {vm.rows.map(({ id, pinned, path, m, label, sample, toggle }) => (
          <div
            key={id}
            className={cn(
              "grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-2",
              pinned && "bg-accent shadow-[-6px_0_var(--blue)]",
            )}
          >
            <Links
              path={path}
              className={cn(
                grid,
                "py-3 text-[15px] leading-snug text-foreground hover:text-primary hover:no-underline lg:text-base xl:text-lg",
              )}
            >
              <span className="font-semibold max-sm:col-span-full">
                <span className="inline-flex max-w-full items-center gap-1">
                  <span>{label}</span>
                  <ArrowUpRight className="shrink-0 text-primary" />
                </span>
                {sample && <small className="ml-2">{sample}</small>}
              </span>
              <Bars m={m} labels={vm.labels} compact scale={vm.max} />
              <span className="text-right font-semibold">
                <Change m={m} />
              </span>
            </Links>
            <Button
              size="icon"
              variant="ghost"
              aria-pressed={pinned}
              aria-label={(pinned ? "取消固定 " : "固定 ") + label}
              onClick={toggle}
            >
              {pinned ? <PinOff /> : <Pin />}
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}
export function Combinations({ sets }: { sets: Summary[] }) {
  const vm = useCombinations(sets);
  return (
    <section>
      <SectionTitle>
        <h2>{vm.title}</h2>
        <small>
          {vm.count} / {vm.entries.length} 组
        </small>
      </SectionTitle>
      {vm.context && <Note className="max-w-[60em]">{vm.context}</Note>}
      <MetricPicker m={vm.metric} set={vm.first} values={vm.values} onChange={vm.selectMetric} />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <FilterPanel entries={vm.entries} />
        <div className="flex max-w-full flex-wrap items-center gap-3 sm:gap-5">
          {vm.canCompare && (
            <Field orientation="horizontal" className="w-auto">
              <FieldLabel>
                <Checkbox checked={vm.original} onCheckedChange={vm.compare} />
                与纯 Forge 比较
              </FieldLabel>
            </Field>
          )}
          <Choice label="排序方式" value={vm.sort} options={sortOptions} onChange={vm.selectSort} />
        </div>
      </div>
      {vm.count ? (
        sets.map((set) => <Group key={set.id} set={set} filter={vm.filter} />)
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{vm.empty}</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            {vm.canSplit && <Button onClick={vm.any}>分别查看</Button>}
            <Button variant="outline" onClick={vm.clear}>
              清空筛选
            </Button>
          </EmptyContent>
        </Empty>
      )}
      {vm.failed.length > 0 && (
        <section className="mt-6 grid gap-3">
          <h3>未完成的组合</h3>
          {vm.failed.map((f) => (
            <Alert key={f.key}>
              <AlertTitle>
                {f.label} · {f.loader}
              </AlertTitle>
              <AlertDescription>
                <p>{f.trigger}</p>
                <p>{f.resolution}</p>
              </AlertDescription>
            </Alert>
          ))}
        </section>
      )}
    </section>
  );
}
