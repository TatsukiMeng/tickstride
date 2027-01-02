import { copyFile, mkdir, mkdtemp, rename, symlink } from "node:fs/promises";
import { join, basename, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildProbe, exclusive, reports, requirePower } from "./host";
import {
  comparison,
  describe,
  elapsed,
  estimate,
  measurePairs,
  requestedCount,
  reportPaths,
  status,
  summary,
  type Comparison,
  type Progress,
} from "./pairs";
import { copyPack, installation, prepareSpawn, provenance, runWorldgen, type Runtime } from "./run";

type Job = { groups: Comparison; runtime: Runtime; reuse: boolean; progress: Progress };

export async function persist(root: string, job: unknown, name = "queue.json") {
  const temporary = join(root, "pending.json");
  await Bun.write(temporary, JSON.stringify(job, null, 2));
  await rename(temporary, join(root, name));
}

export async function frozenInputs(root: string, probe: string, name = basename(probe)) {
  const files = join(root, "inputs");
  await mkdir(files);
  const frozenProbe = join(files, name);
  await copyFile(probe, frozenProbe);
  const copies = new Map<string, string>();
  const copy = async (path: string) => {
    const existing = copies.get(path);
    if (existing) return existing;
    const slot = join(files, String(copies.size));
    const dest = join(slot, basename(path));
    await mkdir(slot);
    await copyFile(path, dest);
    copies.set(path, dest);
    return dest;
  };
  const servers = new Map<string, Runtime["installation"]>();
  const freeze = async (inputs: Comparison, server: Runtime["installation"]) => {
    const pack = inputs.A.pack;
    if (pack && !servers.has(pack)) {
      const base = join(files, "pack-" + pack);
      await mkdir(base);
      for (const name of ["libraries", "eula.txt"])
        await symlink(join(server.base, name), join(base, name));
      await copyPack(server.base, base);
      servers.set(pack, { ...server, base });
    }
    const groups = structuredClone(inputs);
    for (const side of [groups.A, groups.B]) {
      for (const i of side.mods.keys()) side.mods[i] = await copy(side.mods[i]);
      if (side.config) side.config = await copy(side.config);
    }
    return { groups, server: pack ? servers.get(pack)! : server, probe: frozenProbe };
  };
  return { freeze, copy, probe: frozenProbe };
}

export async function freeze(
  root: string,
  inputs: Comparison,
  server: Runtime["installation"],
  probe: string,
) {
  return (await frozenInputs(root, probe)).freeze(inputs, server);
}

export async function sameEnvironment(environment: Runtime["environment"]) {
  const now = await provenance();
  for (const k of ["target", "cpu", "cores", "memory", "arch", "os", "java"] as const)
    if (now[k] !== environment[k]) throw Error("实验环境已改变，请新建对照。变化项 " + k);
}

export async function saveSpawn(
  progress: Progress<unknown>,
  owner: { snapshot?: string },
  prepare: () => Promise<string>,
  save: () => Promise<void>,
) {
  progress.current = "spawn";
  progress.started = new Date().toISOString();
  delete progress.failure;
  await save();
  try {
    owner.snapshot = await prepare();
  } catch (error) {
    progress.failure = "准备出生区 " + (error as Error).message;
    throw error;
  } finally {
    delete progress.current;
    delete progress.started;
    await save();
  }
}

function report({ progress, groups }: Job) {
  return summary(progress.complete, groups, progress.elapsedSeconds);
}

async function execute(root: string, job: Job, signal: AbortSignal, start: number) {
  const { groups, progress, runtime } = job;
  const previous = elapsed(progress);
  const save = async () => {
    progress.elapsedSeconds = previous + (performance.now() - start) / 1000;
    await persist(root, job);
    console.log(status(progress));
    if (!progress.current && progress.complete.length) {
      await Bun.write(join(root, "report.md"), report(job) + "\n");
    }
  };
  if (job.reuse && !runtime.snapshot)
    await saveSpawn(
      progress,
      runtime,
      () => prepareSpawn(root, runtime.installation, groups.A, signal),
      save,
    );
  await measurePairs(
    progress,
    async (group) => {
      const result = await runWorldgen(groups[group], runtime, signal, root);
      console.log(
        `${group} 就绪 ${result.ready.toFixed(3)} s，FULL ${result.full.toFixed(3)} s，整轮 ${result.seconds.toFixed(1)} s`,
      );
      return result;
    },
    save,
  );
  console.log(report(job));
}

export async function pair(args: string[], signal: AbortSignal) {
  const { groups, goal, plan, reuse } = comparison(args);
  console.log(describe(groups, goal, reuse));
  if (plan) return;
  await exclusive(async () => {
    const start = performance.now();
    const server = await installation(groups.A.pack);
    const probe = await buildProbe(signal);
    await requirePower();
    const root = await mkdtemp(join(reports, "worldgen-pair-"));
    console.log(root);
    const frozen = await freeze(root, groups, server, probe);
    const job: Job = {
      groups: frozen.groups,
      reuse,
      runtime: {
        probe: frozen.probe,
        installation: frozen.server,
        environment: await provenance(),
      },
      progress: { goal, complete: [] },
    };
    await execute(root, job, signal, start);
  });
}

export async function resume(args: string[], signal: AbortSignal, readonly: boolean) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { pairs: { type: "string" }, plan: { type: "boolean" }, paths: { type: "boolean" } },
  });
  if (positionals.length !== 1 || (readonly && values.pairs !== undefined))
    throw Error("请指定一份配对实验目录，resume 可用 --pairs 指定总对数");
  const root = resolve(positionals[0]);
  const read = async () => (await Bun.file(join(root, "queue.json")).json()) as Job;
  const view = await read();
  if (readonly) {
    console.log(status(view.progress));
    console.log(report(view));
    if (values.paths) console.log(reportPaths(view.progress));
    return;
  }
  const goal = values.pairs === undefined ? view.progress.goal : requestedCount(values.pairs);
  if (goal < view.progress.complete.length) throw Error("目标对数小于已完成数量");
  console.log(
    describe(
      view.groups,
      goal,
      view.reuse && !view.runtime.snapshot,
      view.progress.complete.length,
    ),
  );
  const eta = estimate(view.progress.complete, goal);
  if (eta) console.log(eta);
  if (values.plan || goal === view.progress.complete.length) return;
  await exclusive(async () => {
    const start = performance.now();
    const job = await read();
    if (goal <= job.progress.complete.length) return;
    await requirePower();
    await sameEnvironment(job.runtime.environment);
    job.progress.goal = goal;
    await execute(root, job, signal, start);
  });
}
