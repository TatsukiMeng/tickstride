import type { Summary } from "@results/model";
import { workload } from "@results/metrics";
import { sampleLabel } from "@results/stats";
import home from "@content/home.json";
import data from "@data/home.json";
import local from "@data/queries.json";
import worldgen from "@content/worldgen.json";
import { articlePath, packPath, resolveArticle } from "@/shared/model/content";
import { asset } from "@/shared/model/url";
import { articles, directory } from "@/shared/model/catalog";
import { useTarget } from "@/shared/viewmodel/use-location";
import { host, loaderName } from "@/features/bench/model/measure";
import { featuredFor } from "../model/featured";

export function useHome() {
  const target = useTarget();
  const { sets, packs, total, shown } = featuredFor(
    target,
    data as unknown as Summary[],
    directory,
  );
  const settings = articles.flatMap((article) => {
    const page = resolveArticle(article, target);
    return page?.id
      ? [{ label: page.title, description: page.description, path: articlePath(target, page.slug) }]
      : [];
  });
  const results = sets.map((set) => ({
    set,
    path: "/bench/" + set.module + "/",
    subtitle: [
      "Minecraft " + set.game,
      loaderName(set),
      "Tickstride " + set.rows[0].artifact,
      host(set.environments[set.rows[0].environmentId]),
    ].join(" · "),
    context: set.scenario === "sites" ? worldgen.context.sites : set.selection,
    regions: set.input.areas!.length,
    perRegion: workload(set).perArea,
    packs: packs
      .filter((p) => p.scenario === set.scenario)
      .map((p) => {
        const row = p.rows[0];
        return {
          path: packPath(p.pack!),
          label: row.label,
          sample: sampleLabel(row),
          m: row.readings[0],
        };
      }),
  }));
  return {
    home,
    local:
      local.game === target.game && local.loader === target.loader
        ? (local as unknown as Summary)
        : undefined,
    install: articlePath(target, "guide/install"),
    art: asset("art/overworld.svg"),
    settings,
    results,
    total,
    shown,
  };
}
