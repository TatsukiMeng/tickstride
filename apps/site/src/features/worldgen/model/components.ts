import type { Summary, SummaryRow } from "@results/model";
import type { Listing } from "@results/catalog";
import { componentPath, type Target } from "@/shared/model/content";
import info from "@content/worldgen.json";
import { metricFor } from "@/features/bench/model/measure";
export type Component = (typeof info.components)[number];
export type ComparisonOption = { set: Summary; row: SummaryRow };
export const components = info.components.map((c) => ({
  ...c,
  path: componentPath(c.id),
  shortTitle: c.title.replace(/优化$/, ""),
}));
export function covers(item: Component, s: Listing) {
  return s.module === info.id && !!item.queries && (s.kind === "queries" || s.scenario === "sites");
}
export function choices(sets: Summary[], item: Component, target: Target) {
  const applicable = sets.filter((s) => s.game === target.game && s.loader === target.loader);
  const options = applicable
    .filter((s) => s.kind === "queries")
    .flatMap((set) =>
      set.rows
        .filter((row) => row.readings.some((m) => item.queries?.includes(m.id)))
        .map((row) => ({ set, row })),
    );
  return { options, scenarios: applicable.filter((s) => s.scenario === "sites") };
}
export function localReadings(row: SummaryRow, item: Component, metric: unknown) {
  const values = row.readings.filter((r) => item.queries?.includes(r.id));
  const m = values.find((r) => r.id === metric) ?? values[0] ?? metricFor(row, "full");
  return { values, m };
}
