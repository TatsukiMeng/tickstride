import type { Detail } from "@results/model";
import { useFilters } from "@/shared/viewmodel/use-location";
import { areaRounds, stageRounds } from "../model/rounds";
import {
  areaContrast,
  areaContext,
  areaReadings,
  stageReadings,
  type BreakdownProps,
} from "../model/stages";

export function useAreas(props: BreakdownProps) {
  const { params, update } = useFilters();
  const batch = Number(params.batch);
  const rows = areaReadings(props);
  const active = rows.find((r) => r.number === batch);
  return {
    labels: props.set.comparison.map((v) => (v === "加装 Tickstride 后" ? "加装后" : v)),
    rows,
    contrast: areaContrast(props),
    selection:
      active && props.detail.row.candidate.runs.length > 1
        ? {
            context: areaContext(props.detail, batch - 1),
            title: active.label + " · " + props.metric.label,
            rounds: areaRounds(props.detail, props.metric, batch - 1),
          }
        : undefined,
    batch,
    toggle: (n: number) => update({ batch: batch === n ? undefined : n, stage: undefined }),
  };
}

export function useStages(detail: Detail) {
  const { params, update } = useFilters();
  const data = stageReadings(detail, String(params.stat ?? "coveredNs"));
  const current = data.rows.find((r) => r.id === params.stage);
  return {
    ...data,
    rounds:
      current && detail.row.recording
        ? stageRounds(detail, current.key, current.reading)
        : undefined,
    count: detail.row.recording?.candidate.runs.length,
    active: params.stage,
    select: (stat: string) => update({ stat }),
    toggle: (id: string, open: boolean) =>
      update({ view: "stages", stage: open ? id : undefined, batch: undefined }),
  };
}

export function useBreakdown(detail: Detail) {
  const { params, update } = useFilters();
  const hasStages = detail.stages.length > 0;
  const view = hasStages && (params.stage || params.view === "stages") ? "stages" : "areas";
  return {
    hasStages,
    view,
    select: (tab: unknown) =>
      update({ view: tab === "stages" ? "stages" : undefined, stage: undefined, batch: undefined }),
  };
}
