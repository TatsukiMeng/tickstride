import type { Summary } from "@results/model";
import type { Target } from "@/shared/model/content";

function sceneTitle(s: Summary) {
  if (s.kind === "queries") return "局部查询";
  return s.title;
}
export function scenarioGroups(sets: Summary[], target: Target, scene: unknown) {
  const matches = sets.filter((s) => s.game === target.game && s.loader === target.loader);
  const main =
    matches.find((s) => s.artifactType === "mod" && s.kind === "generation" && !s.pack) ??
    matches[0];
  const sorted = matches.toSorted((a, b) => Number(!!a.pack) - Number(!!b.pack));
  const scenarios = [...new Set(main ? [main.scenario, ...sorted.map((s) => s.scenario)] : [])];
  const active = scenarios.find((s) => s === scene) ?? main?.scenario;
  const groups = sorted.filter((s) => s.scenario === active);
  const options = scenarios.map((id) => ({
    id,
    title: sceneTitle(sorted.find((s) => s.scenario === id)!),
  }));
  return { groups, active, options };
}
