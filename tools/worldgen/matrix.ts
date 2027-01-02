import { join, resolve, basename } from "node:path";
import { parseArgs } from "node:util";
import { buildProbe, exclusive, probe, requirePower, target } from "./host";
import {
  completed,
  describeMatrix,
  expand,
  remaining,
  type MatrixInput,
  type State,
} from "./matrix-plan";
import { localReport } from "./offline";
import { measurePairs, reportPaths } from "./pairs";
import { queries } from "./queries";
import { frozenInputs, persist, sameEnvironment, saveSpawn } from "./queue";
import { installation, prepareSpawn, provenance, runWorldgen, type Runtime } from "./run";

async function manifests(root: string, state: State, required = false) {
  const sets = completed(state);
  for (const set of sets) {
    const file = join(root, set.id + ".export.json");
    set.probe = state.probe;
    await Bun.write(file, JSON.stringify(set, null, 2) + "\n");
    console.log("本机导出清单 " + file);
  }
  if (required && !sets.length) throw Error("还没有完整数据集，请用 matrix status 查看进度");
}

async function execute(
  root: string,
  state: State,
  signal: AbortSignal,
  allowBattery: boolean,
  only?: string,
) {
  const save = () => persist(root, state, "matrix.json");
  await save();
  for (const job of state.jobs) {
    if (!remaining(job) || (only && job.kind !== only)) continue;
    const { groups, progress: p } = job;
    const server = state.installations[groups.A.pack ?? "smoke"];
    const runtime: Runtime = {
      installation: server,
      probe: state.probe,
      environment: state.environment,
      allowBattery,
    };
    const label = job.set + " / " + job.row + " / " + job.kind;
    if (job.kind === "queries" && !job.snapshot)
      await saveSpawn(
        p,
        job,
        () => prepareSpawn(root, server, groups.B, signal, allowBattery),
        save,
      );
    runtime.snapshot = job.snapshot;
    await measurePairs(
      p,
      async (group) => {
        signal.throwIfAborted();
        console.log(label + " 第 " + (p.complete.length + 1) + " 对 " + group);
        const input = groups[group];
        if (job.kind === "queries")
          return queries(
            { ...input, component: job.component ?? "all", reuse: undefined },
            runtime,
            signal,
            root,
          );
        const { dir, full, ready } = await runWorldgen(input, runtime, signal, root);
        if (job.kind === "timing")
          console.log("就绪 " + ready.toFixed(3) + " s，FULL " + full.toFixed(3) + " s");
        return job.kind === "timing" ? { dir, full, ready } : { dir };
      },
      save,
    );
  }
  await manifests(root, state);
}

export async function matrix(args: string[], signal: AbortSignal) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      "allow-battery": { type: "boolean" },
      only: { type: "string" },
      paths: { type: "boolean" },
    },
  });
  const [action, path] = positionals;
  const only = values.only;
  if (
    only &&
    (!["plan", "run", "resume"].includes(action) ||
      !["timing", "recording", "queries"].includes(only))
  )
    throw Error("plan、run 或 resume 可用 --only timing、recording 或 queries");
  const allowBattery = !!values["allow-battery"];
  if (positionals.length !== 2 || !["plan", "run", "resume", "status", "export"].includes(action))
    throw Error("用法：matrix plan|run 本机清单.json 或 matrix status|resume|export 队列目录");
  if (action === "plan" || action === "run") {
    const input: MatrixInput = await Bun.file(path).json();
    const build = input.build;
    const jar = build ? resolve(build.jar) : resolve(target, process.env.PACK_JAR!);
    const environment = action === "run" ? await provenance() : undefined;
    const revision = build?.revision ?? environment?.commit.slice(0, 7) ?? "工作区";
    const planned = expand(input, revision, jar);
    console.log(describeMatrix(planned, only));
    if (action === "plan") return;
    return exclusive(async () => {
      if (build) await requirePower(allowBattery);
      const source = build
        ? resolve(build.probe)
        : await buildProbe(signal, { withMod: true, allowBattery });
      const root = await localReport("matrix");
      console.log("队列 " + root);
      const inputs = await frozenInputs(root, source, basename(probe()));
      const state: State = {
        ...planned,
        environment: environment!,
        probe: inputs.probe,
        installations: {},
      };
      for (const set of state.manifests) set.builds = { [revision]: await inputs.copy(jar) };
      for (const job of state.jobs) {
        const pack = job.groups.A.pack;
        const key = pack ?? "smoke";
        const frozen = await inputs.freeze(
          job.groups,
          state.installations[key] ?? (await installation(pack)),
        );
        state.installations[key] = frozen.server;
        job.groups = frozen.groups;
      }
      await execute(root, state, signal, allowBattery, only);
    });
  }
  const root = resolve(path);
  const read = async (): Promise<State> => Bun.file(join(root, "matrix.json")).json();
  const view = await read();
  console.log(describeMatrix(view, only));
  if (action === "status" && values.paths)
    for (const job of view.jobs) {
      if (job.progress.complete.length)
        console.log(
          job.set + " / " + job.row + " / " + job.kind + "\n" + reportPaths(job.progress),
        );
    }
  if (action === "export") return manifests(root, view, true);
  if (
    action === "status" ||
    !view.jobs.some((job) => (!only || job.kind === only) && remaining(job))
  )
    return;
  await exclusive(async () => {
    const state = await read();
    await sameEnvironment(state.environment);
    await execute(root, state, signal, allowBattery, only);
  });
}
