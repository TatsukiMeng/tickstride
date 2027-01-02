import { ArrowUpRight, Download, ChevronDown } from "lucide-react";
import type { Detail, Summary, SummaryRow } from "@results/model";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Disclosure } from "@/shared/view/disclosure";
import { Links } from "@/shared/view/navigation";
import { Facts, Note } from "@/shared/view/layout";
import { methodViewModel } from "../../viewmodel/record";

export function Method({ set, row, detail }: { set: Summary; row: SummaryRow; detail: Detail }) {
  const vm = methodViewModel(set, row, detail);
  return (
    <section>
      <Disclosure title="测试方法与版本">
        <p>{set.method}</p>
        {set.kind === "generation" && (
          <p>
            中心 {set.input.side} × {set.input.side} 个区块，外围 {set.input.border}{" "}
            圈。中心区块都满足 <code>isPositionTicking</code> 时记录就绪时间，外围也达到{" "}
            <code>FULL</code> 后结束这批计时。
          </p>
        )}
        <Facts>
          {vm.facts.map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {vm.artifact && (
            <div>
              <dt>Tickstride</dt>
              <dd>
                <a href={vm.artifact}>
                  {row.artifact} <ArrowUpRight />
                </a>{" "}
                · {set.implementation}
              </dd>
            </div>
          )}
          {vm.settings.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd className="grid gap-1">
                {s.flags.length
                  ? s.flags.map((flag) => <code key={flag}>{flag}</code>)
                  : "默认配置"}
              </dd>
            </div>
          ))}
          {vm.upstream.length > 0 && (
            <div>
              <dt>上游模组与依赖</dt>
              <dd>{vm.upstream.join("、")}</dd>
            </div>
          )}
        </Facts>
        <a href={vm.reference}>
          复现步骤 <ArrowUpRight />
        </a>
      </Disclosure>
      <section className="border-t py-5">
        <h3>兼容性与验证</h3>
        <Note>{row.verification.join(" · ")}</Note>
        {row.notes && <p className="mt-2">{row.notes}</p>}
        {vm.pack && (
          <Links className="mt-2 inline-block" path={vm.pack}>
            整合包版本与模组 <ArrowUpRight />
          </Links>
        )}
      </section>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {vm.components.map((c) => (
          <Links key={c.path} path={c.path}>
            {c.title}实测 <ArrowUpRight />
          </Links>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            <Download data-icon="inline-start" />
            下载数据
            <ChevronDown data-icon="inline-end" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuGroup>
              {vm.downloads.map((d) => (
                <DropdownMenuItem key={d.url} render={<a href={d.url} download />}>
                  {d.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </section>
  );
}
