import { ArrowUpRight } from "lucide-react";
import type { Summary } from "@results/model";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Crumbs, Links } from "@/shared/view/navigation";
import { Choice } from "@/shared/view/choice";
import { FileContent } from "@/shared/view/file-content";
import { Disclosure } from "@/shared/view/disclosure";
import { SectionTitle, Note } from "@/shared/view/layout";
import { Rows } from "@/features/bench/view/charts/common";
import { HardwarePanel } from "@/features/bench/view/environment/panel";
import { Rounds } from "@/features/bench/view/record/rounds";
import { EnvironmentButton } from "@/features/bench/view/environment/trigger";
import type { Component, ComparisonOption } from "../model/components";
import { useComponentPage, useComponentResult } from "../viewmodel/use-component";
import { Terrain, ComponentNav } from "./terrain";
import { LocalQuery } from "./local";

function Selected({ item, options }: { item: Component; options: ComparisonOption[] }) {
  const vm = useComponentResult(item, options);
  const { row, set, m, detail } = vm;
  return (
    <>
      <div className="grid items-start gap-7 min-[56.25rem]:grid-cols-[minmax(0,.9fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)] xl:gap-12">
        <Terrain item={item} metric={m.id} work={vm.work} />
        <section className="grid min-w-0 gap-5 max-[56.25rem]:row-start-1">
          <SectionTitle>
            <h1 className="max-sm:text-[28px]">{item.title}</h1>
          </SectionTitle>
          <p className="max-w-[36em] leading-[1.7] sm:text-[clamp(17px,1.33vw,21px)] min-[56.25rem]:max-w-[25em]">
            {item.scope ?? item.summary}
          </p>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t-2 border-foreground pt-3">
            {vm.selector.length === 1 ? (
              <strong>
                {row.label}
                {row.artifact && " · " + row.artifact}
              </strong>
            ) : (
              <Choice
                label="选择测试组合"
                value={vm.selected}
                options={vm.selector}
                onChange={vm.choose}
              />
            )}
            <small>{vm.sample}</small>
          </div>
          <LocalQuery vm={vm} />
          <Links path={vm.record}>
            完整记录与下载 <ArrowUpRight />
          </Links>
        </section>
      </div>
      <div className="mt-6 grid gap-3 border-t pt-2">
        <EnvironmentButton set={set} row={row} />
        {vm.hardware && <HardwarePanel set={set} row={row} />}
        <Disclosure title="测试方法" open={vm.method} onOpenChange={vm.showMethod}>
          <div className="grid max-w-3xl gap-3">
            <p>{vm.version}</p>
            {item.method && <p>{item.method}</p>}
            <p>{set.method}</p>
            <a href={vm.source}>
              测试记录 <ArrowUpRight />
            </a>
          </div>
        </Disclosure>
        <FileContent request={detail}>
          {(data) => <Rounds set={set} m={m} detail={data} />}
        </FileContent>
      </div>
    </>
  );
}

export function ComponentPage({ item, sets }: { item: Component; sets: Summary[] }) {
  const { options, groups, related, reference } = useComponentPage(item, sets);
  return (
    <>
      <Crumbs
        items={[
          ["性能实测", "/bench/"],
          ["世界生成", "/bench/worldgen/?scene=components"],
          [item.title.replace(/优化$/, "")],
        ]}
      />
      <div className="mb-5 min-[56.25rem]:hidden">
        <ComponentNav selected={item.id} />
      </div>
      {options.length ? (
        <Selected item={item} options={options} />
      ) : item.experimental ? (
        <article className="grid items-start gap-7 min-[56.25rem]:grid-cols-2 xl:gap-12">
          <Terrain item={item} metric="" />
          <section className="grid max-w-xl gap-5 max-[56.25rem]:row-start-1 min-[56.25rem]:pt-5">
            <SectionTitle>
              <h1>{item.title}</h1>
              <Badge variant="outline">实验方案</Badge>
            </SectionTitle>
            <p className="text-lg leading-relaxed">{item.summary}</p>
            <h2 className="border-t pt-5">{item.heading}</h2>
            <p className="leading-relaxed">{item.method}</p>
            <Note className="mt-0">{item.caption}</Note>
          </section>
        </article>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>这个版本还没有{item.title}的组件实测。</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      <div className="my-6 flex flex-wrap gap-5">
        {related && (
          <Links path={related.path}>
            {related.label} <ArrowUpRight />
          </Links>
        )}
        <a href={reference}>
          实现原理 <ArrowUpRight />
        </a>
      </div>
      {groups.map((g) => (
        <section key={g.set.id} className="mt-8 border-t pt-6">
          <SectionTitle>
            <h2>{g.title}</h2>
            <Links path={g.path}>
              查看分区与阶段 <ArrowUpRight />
            </Links>
          </SectionTitle>
          <Note>{g.description}</Note>
          <Note className="mt-1 mb-3">{g.set.selection}</Note>
          <Rows set={g.set} />
        </section>
      ))}
    </>
  );
}
