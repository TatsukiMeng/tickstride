import { mean } from "../results/stats";
import { limits } from "../results/environment";
import { mkdtemp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { java, reports, requirePower } from "./host";
import { scenario } from "./options";
import { runServer, setup, type Runtime } from "./run";

export function queryInputs(args: string[]) {
  const component = ["columns", "biomes", "blocks"].includes(args[0]) ? args[0] : "all";
  const rest = component === "all" ? [...args] : args.slice(1);
  const at = rest.indexOf("--reuse");
  const reuse = at < 0 ? undefined : rest.splice(at, 2)[1];
  if (at >= 0 && (!reuse || reuse.startsWith("--"))) throw Error("--reuse 需要组件报告目录");
  const input = scenario(rest);
  if (input.reference || input.flags.some((flag) => !flag.startsWith("-Dtickstride.worldgen.")))
    throw Error("queries 仅支持世界、整合包、配置、--disable 与附加模组");
  return { ...input, component, reuse: reuse && resolve(reuse) };
}

export async function querySnapshot(input: ReturnType<typeof queryInputs>) {
  if (!input.reuse) return;
  const { args, scenario: source } = await Bun.file(join(input.reuse, "environment.json")).json();
  if (!args.some((arg: string) => arg.startsWith("-Dtickstride.queries=")))
    throw Error("--reuse 需要 queries 的组件报告");
  if (
    source.seed !== input.seed ||
    source.amplified !== input.amplified ||
    source.pack !== input.pack
  )
    throw Error("复用出生区须使用相同的种子、世界类型与整合包");
  const world = join(input.reuse, "world");
  if (!(await Bun.file(join(world, "level.dat")).exists())) throw Error("组件报告缺少出生区存档");
  return world;
}

export async function queries(
  input: ReturnType<typeof queryInputs>,
  runtime: Runtime,
  signal: AbortSignal,
  parent = reports,
) {
  await requirePower(runtime.allowBattery);
  const dir = await mkdtemp(join(parent, "worldgen-queries-"));
  console.log(dir);
  await setup(dir, runtime.installation, input, runtime.probe, runtime.snapshot);
  const args = [
    java,
    "-Xms1G",
    input.pack ? "-Xmx9G" : "-Xmx4G",
    "-Dtickstride.queries=" + input.component,
    ...input.flags,
  ];
  await Bun.write(
    join(dir, "environment.json"),
    JSON.stringify({
      ...runtime.environment,
      resources: limits(),
      args,
      scenario: input,
      snapshot: runtime.snapshot,
    }),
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
    const average = mean(ns);
    console.log(
      name +
        " " +
        operations +
        " 次，平均 " +
        (average / 1e6).toFixed(3) +
        " ms，" +
        (average / operations).toFixed(1) +
        " ns/次",
    );
  }
  return { dir };
}
