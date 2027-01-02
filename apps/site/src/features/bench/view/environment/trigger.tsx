import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Summary, SummaryRow } from "@results/model";
import { useEnvironmentToggle } from "../../viewmodel/use-hardware";

export function EnvironmentButton({ set, row }: { set: Summary; row: SummaryRow }) {
  const { expanded, toggle, summary } = useEnvironmentToggle(set, row);
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground sm:text-base">
      <span>{summary}</span>
      <Button variant="link" className="px-0" aria-expanded={expanded} onClick={toggle}>
        测试环境 <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}
