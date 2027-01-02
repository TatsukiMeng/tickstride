import { attributes, accepts, toggleItem, type Filter } from "./filters";
import { reference, metricFor, loaderName } from "./measure";
import type { Summary } from "@results/model";

export function hasReference(set: Summary) {
  return set.artifactType === "mod" && !set.pack && set.rows.some((r) => !r.optimizers.length);
}
export function groupData(set: Summary, metric: unknown, original: boolean) {
  return set.rows.map((row) => {
    const m = metricFor(row, metric);
    return { row, attrs: attributes(set, row), m: original ? reference(set, m) : m };
  });
}

export function matchingSets(sets: Summary[], filter: Filter) {
  const entries = sets.flatMap((s) =>
    [...s.rows, ...(s.failures ?? [])].map((row) => attributes(s, row)),
  );
  const failed = sets.flatMap((s) =>
    (s.failures ?? [])
      .filter((f) => accepts(attributes(s, f), filter))
      .map((issue) => ({
        ...issue,
        key: s.id + "~" + issue.id,
        loader: loaderName(s),
      })),
  );
  return {
    entries,
    failed,
    count: entries.filter((e) => accepts(e, filter)).length,
    canCompare: sets.some((s) => hasReference(s) && s.rows.length > 1),
  };
}
export function pinRows(pins: string[], id: string) {
  return toggleItem(pins, id).slice(-2);
}
export function pinRank(pins: string[], id: string) {
  const index = pins.indexOf(id);
  return index === -1 ? pins.length : index;
}
export const sortOptions = [
  { value: "", label: "默认顺序" },
  { value: "time", label: "用时从短到长" },
  { value: "-time", label: "用时从长到短" },
  { value: "delta", label: "耗时降幅优先" },
  { value: "-delta", label: "耗时增幅优先" },
];

export function selectedSort(value: unknown) {
  return sortOptions.find((option) => option.value === value)?.value ?? "";
}
