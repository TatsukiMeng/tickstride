import { ArrowUpRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Choice } from "@/shared/view/choice";
import { FileContent } from "@/shared/view/file-content";
import { Disclosure } from "@/shared/view/disclosure";
import { Note, SectionTitle } from "@/shared/view/layout";
import type { Summary, SummaryRow } from "@results/model";
import { useHardware } from "../../viewmodel/use-hardware";
import { Comparison } from "./comparison";
import { ReferenceCard } from "./reference";

export function HardwarePanel({ set, row }: { set: Summary; row: SummaryRow }) {
  const vm = useHardware(set, row);
  return (
    <aside
      className="min-w-0 scroll-m-4 bg-secondary p-5 text-muted-foreground sm:p-7 xl:p-8"
      aria-label="测试环境"
      id="hardware"
    >
      <SectionTitle>
        <h2 className="text-foreground">测试环境</h2>
        <Button variant="ghost" size="icon" aria-label="关闭测试环境" onClick={vm.close}>
          <X />
        </Button>
      </SectionTitle>
      <Note className="mb-4">{vm.version}</Note>
      <FileContent request={vm.request} name="测试环境">
        {(data) => (
          <>
            {vm.comparison ? (
              <div className="grid min-w-0 gap-3 border-t py-4">
                <Choice
                  label="对比测试环境"
                  value={vm.comparison}
                  options={vm.choices}
                  onChange={vm.compare}
                  className="w-full"
                />
                <Comparison set={set} first={vm.fields!} id={vm.comparison} />
              </div>
            ) : (
              <dl className="border-t py-4 text-sm leading-relaxed xl:text-[15px]">
                {[...vm.fields!].map(([key, value]) => (
                  <div key={key} className="grid grid-cols-[auto_1fr] gap-3 py-1.5">
                    <dt>{key}</dt>
                    <dd className="text-right font-medium text-foreground [overflow-wrap:anywhere]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {vm.choices.length > 0 && (
              <Button variant="link" className="mb-4 px-0" onClick={vm.toggleCompare}>
                {vm.comparison ? "结束对比" : "对比环境"}
                <ArrowUpRight data-icon="inline-end" />
              </Button>
            )}
            {data.references.length > 0 && (
              <Disclosure title="同型号参考" open={vm.showReference} onOpenChange={vm.setReference}>
                {vm.showReference &&
                  data.references.map((ref) => <ReferenceCard key={ref.url} url={ref.url} />)}
              </Disclosure>
            )}
          </>
        )}
      </FileContent>
    </aside>
  );
}
