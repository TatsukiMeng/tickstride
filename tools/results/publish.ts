import { join } from "node:path";
import { auditWorldgen } from "../worldgen/audit";
import { interruption } from "../worldgen/host";
import { collect, type Manifest } from "./export";
import type { Dataset } from "./model";
import { requireSamples } from "./stats";

async function fromManifest(file: string, signal: AbortSignal) {
  const plan: Manifest = await Bun.file(file).json();
  return plan.artifactType === "mod" && plan.kind !== "idle"
    ? auditWorldgen(plan, signal)
    : collect(plan);
}

try {
  const args = Bun.argv.slice(2);
  const cached = args[0] === "--from-audit";
  if (cached) args.shift();
  if (!args.length)
    throw Error("用法：./dev benchmark export 本机清单.json… 或 export --from-audit 复核目录…");
  const signal = interruption();
  for (const file of args) {
    const data: Dataset = cached
      ? await Bun.file(join(file, "dataset.json")).json()
      : await fromManifest(file, signal);
    for (const row of data.rows) requireSamples(row);
    const path = join("scenarios", data.module, "results", data.scenario, data.id + ".json");
    await Bun.write(path, JSON.stringify(data, null, 2) + "\n");
    console.log("已导出", path, data.rows.length, "组");
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
