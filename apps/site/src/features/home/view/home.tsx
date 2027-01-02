import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Links } from "@/shared/view/navigation";
import { Note, SectionTitle } from "@/shared/view/layout";
import { Rows, TotalTitle, Change } from "@/features/bench/view/charts/common";
import { amount } from "@results/metrics";
import { QueryOverview } from "@/features/worldgen/view/query-overview";
import { useHome } from "../viewmodel/use-home";

export function Home() {
  const { home, install, art, settings, results, total, shown, local } = useHome();
  return (
    <>
      <section className="grid items-center gap-6 py-[clamp(28px,3.2vw,52px)] min-[56.25rem]:grid-cols-[1fr_1.22fr] lg:grid-cols-[.89fr_1.43fr] lg:gap-[clamp(16px,4vw,60px)]">
        <div>
          <h1 className="text-[clamp(50px,14vw,82px)] leading-[1.02] font-[780] tracking-[-.076em] min-[56.25rem]:text-[clamp(65px,6.5vw,101px)]">
            Tickstride
          </h1>
          <h2 className="mt-3 text-[clamp(19px,1.72vw,28px)] font-[610] lg:mt-5">
            {home.headline}
          </h2>
          <p className="mt-3 max-w-[34em] text-[clamp(16px,1.21vw,19px)] leading-[1.8] text-balance text-muted-foreground min-[56.25rem]:max-w-[24em]">
            {home.intro}
          </p>
          <div className="mt-5 flex items-center gap-6 lg:mt-8 lg:gap-8">
            <Button
              size="lg"
              nativeButton={false}
              render={<Link to={install} />}
              className="h-11 gap-3 px-5 text-base hover:no-underline"
            >
              <BookOpen data-icon="inline-start" />
              安装指南
            </Button>
            <Links path="/bench/worldgen/" className="flex items-center gap-2">
              查看实测 <ArrowRight />
            </Links>
          </div>
        </div>
        <img
          className="aspect-[1.93] h-auto w-full object-cover sm:aspect-[2.125] min-[56.25rem]:max-lg:h-full"
          src={art}
          alt="雪山脚下的村庄与河谷"
          width="850"
          height="400"
        />
      </section>
      {local && <QueryOverview set={local} />}
      {results.map(({ set, path, subtitle, regions, perRegion, packs, context }) => (
        <section className="border-t border-foreground pt-6 sm:pt-8" key={set.id}>
          <SectionTitle>
            <h2>
              <TotalTitle set={set} />
            </h2>
            <Links path={path}>
              按模组查找 <ArrowUpRight />
            </Links>
          </SectionTitle>
          <Note>{subtitle}</Note>
          <Note className="mt-1 mb-4">
            每轮在 {regions} 个区域各生成 {perRegion} 个区块，表中为各轮总耗时的平均值。{context}
          </Note>
          <Rows set={set} />
          {packs.map(({ path: to, label, sample, m }) => (
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-secondary p-3 text-sm sm:px-5 sm:py-4 sm:text-base"
              key={to}
            >
              <Links path={to}>
                {label} <ArrowUpRight />
              </Links>
              <span>
                {sample}　原包 {amount(m.before, m.unit)}，加装后 {amount(m.after, m.unit)}（
                <Change m={m} />）
              </span>
            </div>
          ))}
          {shown < total && (
            <Note>
              精选 {shown} / {total} 组 · <Links path={path}>全部实测</Links>
            </Note>
          )}
        </section>
      ))}
      <section className="mt-12">
        <h2 className="mb-5">常用设置</h2>
        {settings.map(({ path, label, description }) => (
          <Links
            key={path}
            path={path}
            className="grid grid-cols-[1fr_auto] items-center gap-1.5 border-t py-5 text-base text-foreground hover:text-primary hover:no-underline sm:grid-cols-[9rem_1fr_auto] sm:gap-4 sm:text-lg lg:grid-cols-[12rem_1fr_auto]"
          >
            <strong>{label}</strong>
            <span className="col-span-full row-start-2 text-sm font-normal text-muted-foreground sm:col-auto sm:row-auto sm:text-base">
              {description}
            </span>
            <ArrowRight />
          </Links>
        ))}
      </section>
    </>
  );
}
