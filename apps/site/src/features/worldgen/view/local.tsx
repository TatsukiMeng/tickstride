import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Note } from "@/shared/view/layout";
import { Chart } from "@/features/bench/view/charts/plots";
import { ReadingTable } from "@/features/bench/view/record/reading-table";
import type { ComponentResult } from "../viewmodel/use-component";

export function LocalQuery({ vm }: { vm: ComponentResult }) {
  const { m, set, row } = vm;
  return (
    <>
      <Tabs value={m.id} onValueChange={vm.selectMetric}>
        <TabsList variant="line" aria-label="查询方式">
          {vm.queryModes.map(({ value, label }) => (
            <TabsTrigger value={value} key={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Chart title={m.label + "耗时"} m={m} sub={vm.work} set={set} />
      <ReadingTable set={set} caption="每批耗时" list={vm.values} />
      <Note className="mt-0">
        两侧都安装 Tickstride {row.artifact}，同时切换结构选址、群系采样和方块读写。
        {set.input.warmup}。
      </Note>
    </>
  );
}
