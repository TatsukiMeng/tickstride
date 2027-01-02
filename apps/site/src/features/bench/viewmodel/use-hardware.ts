import { useQuery } from "@tanstack/react-query";
import type { Detail, Summary, SummaryRow, Hardware, Reference } from "@results/model";
import { directory } from "@/shared/model/catalog";
import { useFilters } from "@/shared/viewmodel/use-location";
import { useFile } from "@/shared/viewmodel/use-file";
import { getSummary } from "../model/catalog";
import { host, loaderName, packName } from "../model/measure";
import { specifications, withVersion, differences, type Fields } from "../model/environment";

export function useEnvironmentToggle(set: Summary, row: SummaryRow) {
  const { params, update } = useFilters();
  const expanded = !!params.env;
  return {
    expanded,
    summary: host(set.environments[row.environmentId]),
    toggle: () =>
      update({
        env: expanded ? undefined : 1,
        ref: undefined,
        compare: undefined,
        otherRow: undefined,
      }),
  };
}
function useMachine(set: Summary, row: SummaryRow) {
  const request = useFile<Hardware>(set.environments[row.environmentId].url);
  const detail = useFile<Detail>(row.detailUrl);
  const fields = request.data && specifications(set, request.data.environment, detail.data);
  return { request, detail, fields };
}

export function useHardware(set: Summary, row: SummaryRow) {
  const { params, update } = useFilters();
  const { toggle } = useEnvironmentToggle(set, row);
  const machine = useMachine(set, row);
  const others = directory
    .filter((s) => s.id !== set.id)
    .toSorted((a, b) => Number(b.scenario === set.scenario) - Number(a.scenario === set.scenario));
  const picked = others.find((s) => s.id === params.compare) ?? others[0];
  const comparison = params.compare && picked ? picked.id : undefined;
  return {
    ...machine,
    close: toggle,
    version: "Minecraft " + set.game + " · " + loaderName(set),
    showReference: !!params.ref,
    setReference: (open: boolean) => update({ ref: open ? 1 : undefined }),
    comparison,
    choices: others.map((s) => ({
      value: s.id,
      label: [s.pack ? packName(s) : s.title, loaderName(s), s.environments[0].cpu, s.id]
        .filter(Boolean)
        .join(" · "),
    })),
    compare: (id?: string) => update({ compare: id, otherRow: undefined }),
    toggleCompare: () =>
      update({ compare: comparison ? undefined : picked.id, otherRow: undefined }),
  };
}
export function useOtherSummary(id: string) {
  return useQuery({ queryKey: ["summary", id], queryFn: () => getSummary(id) });
}
export function useComparison(first: Fields, set: Summary, other: Summary) {
  const { params, update } = useFilters();
  const row = other.rows.find((r) => r.id === params.otherRow) ?? other.rows[0];
  const { request, detail, fields } = useMachine(other, row);
  return {
    request,
    detail,
    options: other.rows.map((r) => ({ value: r.id, label: r.label })),
    value: row.id,
    select: (otherRow: string) => update({ otherRow }),
    labels: [set, other].map((s) => (s.pack ? packName(s) : s.title)),
    values: fields ? differences(withVersion(set, first), withVersion(other, fields)) : [],
  };
}
export function useReference(url: string) {
  return useFile<Reference>(url);
}
