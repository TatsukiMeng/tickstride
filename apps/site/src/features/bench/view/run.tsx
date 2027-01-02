import { cn } from "cn";
import type { Summary, SummaryRow } from "@results/model";
import { Empty, EmptyHeader, EmptyTitle, EmptyContent } from "@/components/ui/empty";
import { Choice } from "@/shared/view/choice";
import { FileContent } from "@/shared/view/file-content";
import { Crumbs, Links } from "@/shared/view/navigation";
import { useRun, useSingleRun } from "../viewmodel/use-run";
import { EnvironmentButton } from "./environment/trigger";
import { HardwarePanel } from "./environment/panel";
import { MetricPicker, Overview } from "./charts/plots";
import { TotalTitle } from "./charts/common";
import { Method } from "./record/method";
import { RoundDifferences, Rounds } from "./record/rounds";
import { Breakdown } from "./record/stages";
import { ReadingTable } from "./record/reading-table";
import { Combinations } from "./combinations/list";

function SingleRun({ set, row }: { set: Summary; row: SummaryRow }) {
  const vm = useSingleRun(set, row);
  return (
    <div
      className={cn(
        "grid items-start gap-x-(--gutter) gap-y-0",
        vm.hardware
          ? "min-[68.75rem]:grid-cols-[minmax(0,1.44fr)_minmax(430px,1fr)]"
          : "min-[68.75rem]:grid-cols-[minmax(0,2fr)_minmax(280px,.9fr)]",
      )}
    >
      <div className="min-w-0">
        <h1 className="max-sm:text-[27px]">
          {vm.generation ? <TotalTitle set={set} /> : set.title}
        </h1>
        <div className="my-4">
          {vm.options.length > 1 ? (
            <Choice
              label="选择模组组合"
              options={vm.options}
              value={row.id}
              onChange={vm.selectRow}
              className="h-auto min-h-10 max-w-full [&_[data-slot=select-value]]:whitespace-normal"
            />
          ) : (
            <h2 className="text-xl text-muted-foreground">{row.label}</h2>
          )}
        </div>
        <EnvironmentButton set={set} row={row} />
      </div>
      <div className="min-w-0 min-[68.75rem]:col-start-1">
        <MetricPicker
          set={set}
          values={row.readings}
          m={vm.m}
          label={vm.generation ? "计时终点" : "测试项目"}
          onChange={vm.selectMetric}
        />
        <Overview set={set} row={row} m={vm.m} />
        <FileContent request={vm.detail}>
          {(data) => (
            <>
              {vm.generation ? (
                <>
                  <RoundDifferences detail={data} m={vm.m} />
                  <Breakdown set={set} detail={data} metric={vm.m} />
                </>
              ) : (
                <ReadingTable set={set} list={row.readings} caption="测试项目" />
              )}
              <Rounds set={set} m={vm.m} detail={data} />
              <Method set={set} row={row} detail={data} />
            </>
          )}
        </FileContent>
      </div>
      <div
        className={cn(
          "min-w-0 min-[68.75rem]:col-start-2 min-[68.75rem]:row-span-2 min-[68.75rem]:row-start-1",
          vm.hardware && "max-[68.75rem]:row-start-2",
          "max-[68.75rem]:mt-5",
        )}
      >
        {vm.hardware ? (
          <HardwarePanel set={set} row={row} />
        ) : (
          <aside className="grid justify-items-start gap-3 bg-secondary p-6 text-muted-foreground xl:p-8">
            <h3 className="text-foreground">测试条件</h3>
            <p>{vm.version}</p>
            <p>
              {set.date}
              {row.artifact && " · Tickstride " + row.artifact}
            </p>
            {vm.generation && (
              <p>
                {set.input.areas!.length} 个区域各生成 {vm.perArea} 个区块，中心 {set.input.side} ×{" "}
                {set.input.side} 个。
              </p>
            )}
            {set.selection && <p className="border-t border-border pt-3">{set.selection}</p>}
          </aside>
        )}
      </div>
    </div>
  );
}

export function RunPage({ set }: { set: Summary }) {
  const { row, back, crumbs, missing } = useRun(set);
  return (
    <>
      <Crumbs items={crumbs} />
      {missing ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>找不到这套组合</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Links path={back}>查看全部组合</Links>
          </EmptyContent>
        </Empty>
      ) : row ? (
        <SingleRun set={set} row={row} />
      ) : (
        <Combinations sets={[set]} />
      )}
    </>
  );
}
