import type { Listing } from "@results/catalog";
import { packPath, type Target } from "@/shared/model/content";
import { loaderName, packName } from "@/features/bench/model/measure";

export function packGroups(sets: Listing[], target: Target) {
  const groups = new Map<
    string,
    { path: string; title: string; environment: string; scenarios: string[] }
  >();
  for (const s of sets) {
    if (!s.pack || s.game !== target.game || s.loader !== target.loader) continue;
    const path = packPath(s.pack);
    const group = groups.get(path) ?? {
      path,
      title: packName(s),
      environment: [loaderName(s), s.environments[0].cpu].filter(Boolean).join(" · "),
      scenarios: [],
    };
    group.scenarios.push(s.title.split(" · ").at(-1)!);
    groups.set(path, group);
  }
  return [...groups.values()];
}

export function searchMods(entries: [string, string][], term: string) {
  const key = term.trim().toLowerCase();
  return key ? entries.filter(([id, v]) => (id + " " + v).toLowerCase().includes(key)) : entries;
}
