import type { Summary } from "@results/model";
import { useFilters, useTarget } from "@/shared/viewmodel/use-location";
import { directory } from "@/shared/model/catalog";
import { moduleName } from "../model/measure";
import { scenarioGroups } from "../model/scenarios";
import { asset } from "@/shared/model/url";

export function useModule(sets: Summary[]) {
  const target = useTarget();
  const { params, update } = useFilters();
  const module = sets[0].module;
  const modules = [...new Set(directory.map((s) => s.module))].map((id) => ({
    title: moduleName(id),
    path: "/bench/" + id + "/",
  }));
  const { active, groups, options } = scenarioGroups(sets, target, params.scene);
  const worldgen = module === "worldgen";
  return {
    title: moduleName(module),
    target,
    modules,
    groups,
    options,
    worldgen,
    active,
    art: worldgen ? asset("art/overworld.svg") : undefined,
    tab: worldgen && params.scene === "components" ? "components" : active,
    select: (scene: unknown) => update({ scene: String(scene), metric: undefined }),
  };
}
