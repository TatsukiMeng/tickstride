import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Disclosure } from "@/shared/view/disclosure";
import { Choice } from "@/shared/view/choice";
import { Links } from "@/shared/view/navigation";
import { Note, SectionTitle } from "@/shared/view/layout";
import type { Detail, Summary } from "@results/model";
import { useBreakdown, useStages } from "../../viewmodel/use-breakdown";
import type { BreakdownProps } from "../../model/stages";
import { Change } from "../charts/common";
import { Bars, Legend } from "../charts/plots";
import { ReadingTable } from "./reading-table";
import { Areas } from "./areas";

function Stages({ set, detail }: { set: Summary; detail: Detail }) {
  const vm = useStages(detail);
  return (
    <div>
      <SectionTitle className="py-4">
        <div className="min-w-0 flex-1 basis-60">
          {vm.choice?.id === "coveredNs" && (
            <Note className="mt-0">同一阶段的并行任务只计一次。不同阶段会重叠。</Note>
          )}
          {vm.count && (
            <Note className="mt-0">
              阶段数据单独录制，各 {vm.count} 轮。P50 和 P95 先按轮计算，再取平均。
            </Note>
          )}
        </div>
        {vm.choice && (
          <Choice
            label="阶段统计指标"
            value={vm.choice.id}
            options={vm.options}
            onChange={vm.select}
          />
        )}
      </SectionTitle>
      <SectionTitle className="mb-3">
        <small>{vm.choice?.label}</small>
        <Legend labels={set.comparison} />
      </SectionTitle>
      {vm.rows.map(({ id, label, reading: m, readings, links }) => (
        <Collapsible
          key={id}
          open={id === vm.active}
          onOpenChange={(open) => void vm.toggle(id, open)}
        >
          <CollapsibleTrigger className="group grid w-full grid-cols-[minmax(0,1fr)_5em_1rem] items-center gap-2 border-t py-3 text-left font-medium hover:text-primary aria-expanded:text-primary sm:grid-cols-[minmax(6.5rem,1fr)_minmax(0,3fr)_5.6em_1rem] xl:text-base">
            <span>{label}</span>
            <span className="max-sm:col-span-full max-sm:row-start-2">
              <Bars m={m} labels={set.comparison} compact scale={vm.scale} />
            </span>
            <span className="text-right font-semibold">
              <Change m={m} />
            </span>
            <ChevronDown className="size-4 transition-transform group-aria-expanded:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent className="mb-4 grid gap-3 bg-secondary p-3 sm:px-5">
            <ReadingTable set={set} list={readings} caption={label} />
            {vm.active === id && vm.rounds && (
              <ReadingTable set={set} list={vm.rounds} caption={"各轮 · " + m.label} />
            )}
            {links.map((c) => (
              <Links key={c.path} path={c.path}>
                {c.title} <ArrowUpRight />
              </Links>
            ))}
          </CollapsibleContent>
        </Collapsible>
      ))}
      {vm.extra.length > 0 && (
        <section className="mt-7">
          <h3 className="my-4">任务执行与排队</h3>
          <ReadingTable set={set} caption="单次任务 P50" list={vm.queue} />
          <Disclosure title="任务数与分位数">
            {vm.extra.map((s) => (
              <ReadingTable key={s.id} set={set} caption={s.id} list={[s.count, ...s.metrics]} />
            ))}
          </Disclosure>
        </section>
      )}
    </div>
  );
}

export function Breakdown(props: BreakdownProps) {
  const { set, detail } = props;
  const { hasStages, view, select } = useBreakdown(detail);
  return (
    <Tabs value={view} onValueChange={select}>
      <TabsList variant="line" aria-label="耗时明细">
        <TabsTrigger value="areas">分区耗时</TabsTrigger>
        {hasStages && (
          <TabsTrigger value="stages">各阶段耗时 · {set.input.areas?.length} 区合计</TabsTrigger>
        )}
      </TabsList>
      <TabsContent value="areas">
        <Areas {...props} />
      </TabsContent>
      <TabsContent value="stages">
        <Stages set={set} detail={detail} />
      </TabsContent>
    </Tabs>
  );
}
