import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { java, reports, requirePower } from "./host";
import { scenario } from "./options";
import { runServer, setup, type Runtime } from "./run";

export function queryInputs(args: string[]) {
  const component = ["columns", "biomes", "blocks"].includes(args[0]) ? args[0] : "all";
  const input = scenario(component === "all" ? args : args.slice(1));
  if (input.reference || input.flags.some((flag) => !flag.startsWith("-Dtickstride.worldgen.")))
    throw Error("queries 仅支持世界、整合包、配置、--disable 与附加模组");
  return { ...input, component };
}

export async function queries(
  input: ReturnType<typeof queryInputs>,
  runtime: Runtime,
  signal: AbortSignal,
) {
  await requirePower();
  const dir = await mkdtemp(join(reports, "worldgen-queries-"));
  console.log(dir);
  await setup(dir, runtime.installation, input, runtime.probe);
  const args = [
    java,
    "-Xms1G",
    input.pack ? "-Xmx9G" : "-Xmx4G",
    "-Dtickstride.queries=" + input.component,
    ...input.flags,
  ];
  await Bun.write(
    join(dir, "environment.json"),
    JSON.stringify({ ...runtime.environment, args, scenario: input }),
  );
  await runServer(
    dir,
    [...args, runtime.installation.launch, "--nogui"],
    signal,
    input.pack ? 600000 : 180000,
  );
  const run: {
    mods: Record<string, string>;
    samples: Record<string, { operations: number; ns: number[] }>;
  } = await Bun.file(join(dir, "queries.json")).json();
  if (input.flags.length && !run.mods.tickstride)
    throw Error("--disable 需要加载 Tickstride 正式 JAR");
  for (const [name, { operations, ns }] of Object.entries(run.samples)) {
    const median = ns.toSorted((a, b) => a - b)[1];
    console.log(
      name +
        " " +
        operations +
        " 次，中位 " +
        (median / 1e6).toFixed(3) +
        " ms，" +
        (median / operations).toFixed(1) +
        " ns/次",
    );
  }
}
