import { useState } from "react";
import { articlePath, runPath } from "@/shared/model/content";
import { directory, targets } from "@/shared/model/catalog";
import { asset, withParams } from "@/shared/model/url";
import { useFilters, useTarget } from "@/shared/viewmodel/use-location";
import { useFile } from "@/shared/viewmodel/use-file";
import type { Detail, Summary } from "@results/model";
import { metricFor, packName, loaderName } from "@/features/bench/model/measure";
import { packGroups } from "../model/packs";

export function usePacks() {
  const target = useTarget();
  return { target, groups: packGroups(directory, target) };
}

export function usePack(sets: Summary[]) {
  const { params, update } = useFilters();
  const set = sets.find((s) => s.id === params.set) ?? sets[0];
  const row = set.rows.find((r) => r.id === params.row) ?? set.rows[0];
  const m = metricFor(row, params.metric);
  const detail = useFile<Detail>(row.detailUrl);
  const target = targets.find(
    (t) => t.game === set.game && t.loader === set.loader && t.build === row.artifact,
  );
  const [expanded, expand] = useState(false);
  return {
    set,
    row,
    m,
    detail,
    expanded,
    expand,
    title: packName(set),
    hardware: !!params.env,
    picture: asset("art/overworld.svg"),
    install: target && articlePath(target, "guide/install"),
    subtitle: [
      "Minecraft " + set.game,
      loaderName(set),
      row.artifact && "Tickstride " + row.artifact,
      set.date,
    ]
      .filter(Boolean)
      .join(" · "),
    run: withParams(runPath(set), { row: row.id, metric: m.id, batch: params.batch }),
    choices: sets.map((s) => ({ value: s.id, label: s.title })),
    combinations: set.rows.map((r) => ({ value: r.id, label: r.label })),
    chooseSet: (value: string) =>
      update({ set: value, row: undefined, batch: undefined, metric: undefined }),
    chooseRow: (id: string) => update({ row: id }),
    chooseMetric: (metric: string) => update({ metric }),
  };
}
