import type { Summary } from "@results/model";
import type { Listing } from "@results/catalog";
import type { Target } from "@/shared/model/content";

export function featuredFor(target: Target, selected: Summary[], directory: Listing[]) {
  const matches = (s: Pick<Summary, "game" | "loader">) =>
    s.game === target.game && s.loader === target.loader;
  const picks = selected.filter(matches);
  const sets = picks.filter((s) => !s.pack);
  const packs = picks.filter((s) => s.pack);
  const total = directory
    .filter((s) => matches(s) && s.scenario === sets[0]?.scenario && s.artifactType === "mod")
    .reduce((n, s) => n + s.count, 0);
  const shown = picks.reduce((n, s) => n + s.rows.length, 0);
  return { sets, packs, total, shown };
}
