import type { Summary } from "@results/model";
import { queries } from "@results/metrics";
import { sampleLabel } from "@results/stats";
import { withParams } from "@/shared/model/url";
import { runPath } from "@/shared/model/content";
import { loaderName } from "@/features/bench/model/measure";
import info from "@content/worldgen.json";
import { components } from "../model/components";

export function queryOverview(set: Summary) {
  const row = set.rows[0];
  return {
    path: runPath(set),
    subtitle: [
      loaderName(set),
      "Tickstride " + row.artifact,
      set.comparison.join(" / "),
      sampleLabel(row),
    ].join(" · "),
    context: info.context.queries,
    columns: components
      .filter((item) => item.queries)
      .map((item) => ({
        title: item.title,
        path: item.path,
        metrics: row.readings
          .filter((m) => item.queries?.includes(m.id))
          .map((m) => ({
            m,
            times:
              m.before === undefined
                ? undefined
                : m.before.toFixed(1) + " → " + m.after.toFixed(1) + " " + m.unit,
            link: withParams(item.path, { set: set.id, row: row.id, metric: m.id }),
            work: queries[m.label].work,
          })),
      })),
  };
}
