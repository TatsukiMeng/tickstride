import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Summary, SummaryRow } from "@results/model";
import { host } from "./common";
import { useFilters } from "@/lib/site";
export function EnvironmentButton({ set, row }: { set: Summary; row: SummaryRow }) {
  const { params, update } = useFilters();
  return (
    <div className="env-link">
      <span>{host(set.environments[row.environmentId])}</span>
      <Button
        variant="link"
        className="text-button"
        aria-expanded={!!params.env}
        onClick={() =>
          void update({
            env: params.env ? undefined : 1,
            ref: undefined,
            compare: undefined,
            otherRow: undefined,
          })
        }
      >
        测试环境 <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}
