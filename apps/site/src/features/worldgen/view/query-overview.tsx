import { ArrowUpRight } from "lucide-react";
import type { Summary } from "@results/model";
import { Links } from "@/shared/view/navigation";
import { Note, SectionTitle } from "@/shared/view/layout";
import { Change } from "@/features/bench/view/charts/common";
import { queryOverview } from "../viewmodel/overview";

export function QueryOverview({ set }: { set: Summary }) {
  const vm = queryOverview(set);
  return (
    <section className="border-t border-foreground py-6 sm:py-8">
      <SectionTitle>
        <h2>组件实测</h2>
        <Links path={vm.path}>
          全部查询 <ArrowUpRight />
        </Links>
      </SectionTitle>
      <Note>{vm.subtitle}</Note>
      <p className="mt-2 max-w-[65em] text-sm sm:text-base">{vm.context}</p>
      <div className="mt-5 grid gap-x-8 gap-y-5 min-[50rem]:grid-cols-3 xl:gap-x-14">
        {vm.columns.map(({ title, path, metrics }) => (
          <section className="min-w-0" key={path}>
            <h3 className="border-b pb-2">
              <Links path={path} className="text-foreground hover:text-primary">
                {title} <ArrowUpRight className="text-primary" />
              </Links>
            </h3>
            <div className="grid">
              {metrics.map(({ m, link, work, times }) => (
                <Links
                  key={m.id}
                  path={link}
                  title={work}
                  className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-0.5 py-2 font-medium text-foreground tabular-nums hover:text-primary"
                >
                  <span>{m.label}</span>
                  {times && (
                    <span className="col-span-full row-start-2 text-sm font-normal text-muted-foreground">
                      {times}
                    </span>
                  )}
                  <strong className="col-start-2 row-start-1">
                    <Change m={m} />
                  </strong>
                </Links>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
