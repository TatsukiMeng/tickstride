import { lazy, Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Summary } from "@results/model";
import { Crumbs, Links } from "@/shared/view/navigation";
import { Choice } from "@/shared/view/choice";
import { Note } from "@/shared/view/layout";
import { Disclosure } from "@/shared/view/disclosure";
import { FileContent } from "@/shared/view/file-content";
import { Spinner } from "@/components/ui/spinner";
import { TotalTitle } from "@/features/bench/view/charts/common";
import { HardwarePanel } from "@/features/bench/view/environment/panel";
import { EnvironmentButton } from "@/features/bench/view/environment/trigger";
import { Areas } from "@/features/bench/view/record/areas";
import { RoundDifferences, Rounds } from "@/features/bench/view/record/rounds";
import { MetricPicker, Overview } from "@/features/bench/view/charts/plots";
import { usePack } from "../viewmodel/use-pack";
const ModList = lazy(() => import("./mod-list"));

export function Pack({ sets }: { sets: Summary[] }) {
  const vm = usePack(sets);
  const { set, row, m, detail } = vm;
  return (
    <>
      <Crumbs items={[["整合包", "/packs/"], [vm.title]]} />
      <div className="grid items-start gap-8 min-[71.875rem]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:gap-14">
        <div className="min-w-0">
          <h1 className="max-sm:text-[29px]">{vm.title}</h1>
          <Note>{vm.subtitle}</Note>
          <EnvironmentButton set={set} row={row} />
          <div className="my-5 flex flex-wrap gap-3">
            {vm.choices.length > 1 && (
              <Choice
                label="已测场景"
                value={set.id}
                onChange={vm.chooseSet}
                options={vm.choices}
              />
            )}
            {vm.combinations.length > 1 && (
              <Choice
                label="选择模组组合"
                value={row.id}
                onChange={vm.chooseRow}
                options={vm.combinations}
              />
            )}
          </div>
          <h2>{set.kind === "generation" ? <TotalTitle set={set} /> : set.title}</h2>
          {set.selection && <Note>{set.selection}</Note>}
          <MetricPicker set={set} m={m} values={row.readings} onChange={vm.chooseMetric} />
          <Overview set={set} row={row} m={m} />
          <FileContent request={detail}>
            {(data) => (
              <>
                {set.input.areas && <RoundDifferences detail={data} m={m} />}
                {set.input.areas && <Areas set={set} detail={data} metric={m} />}
                <Rounds set={set} m={m} detail={data} />
              </>
            )}
          </FileContent>
          <Links path={vm.run} className="mt-4 inline-block">
            生成阶段与完整数据 <ArrowUpRight />
          </Links>
        </div>
        <aside className="grid min-w-0 gap-6">
          {vm.hardware ? (
            <HardwarePanel set={set} row={row} />
          ) : (
            <img
              className="w-full object-cover max-[71.875rem]:max-h-[220px]"
              width={850}
              height={400}
              src={vm.picture}
              alt="雪林村庄示意"
            />
          )}
          <section className="grid gap-2 leading-relaxed">
            <h2>服务端安装</h2>
            <p>
              {row.optimizers.length > 0 && "保留原包中的 " + row.optimizers.join("、") + "。"}将
              Tickstride 放入服务端的 <code>mods/</code> 目录，重启服务器。
            </p>
            {vm.install && (
              <Links path={vm.install}>
                安装与版本确认 <ArrowUpRight />
              </Links>
            )}
          </section>
          <section>
            <h3 className="mb-2">验证记录</h3>
            <p>{row.notes}</p>
            <Note>{row.verification.join(" · ")}</Note>
          </section>
          <Disclosure title="查看模组清单" open={vm.expanded} onOpenChange={vm.expand}>
            {vm.expanded && (
              <FileContent request={detail}>
                {(data) => (
                  <Suspense fallback={<Spinner />}>
                    <ModList url={data.modsUrl} mods={data.row.mods} />
                  </Suspense>
                )}
              </FileContent>
            )}
          </Disclosure>
        </aside>
      </div>
    </>
  );
}
