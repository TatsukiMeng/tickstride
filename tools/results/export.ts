import { basename, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { WorldgenResult } from "../worldgen-report";
import type { Result } from "../ticks";
import type { Progress } from "../worldgen/pairs";
import type { Dataset, Environment, Row, Run, Side } from "./model";
import { snapshot, type LocalMeta, type VMInfo } from "./environment";
import { areas, readStages, workers, structureQueries } from "./worldgen";

type InputRow = Pick<
  Row,
  "id" | "label" | "optimizers" | "notes" | "verification" | "singleRunReason"
> & {
  queue?: string;
  reopen?: string;
  idle?: string;
  pairs?: [string | null, string][];
  order?: string[];
  recording?: {
    method: string;
    pairs: [string, string][];
    order: string[];
  };
};
export type Manifest = Pick<
  Dataset,
  | "id"
  | "module"
  | "scenario"
  | "kind"
  | "date"
  | "title"
  | "pack"
  | "comparison"
  | "method"
  | "selection"
  | "source"
  | "component"
  | "artifactType"
  | "implementation"
  | "failures"
> & {
  machineId: string;
  cpuId?: string;
  gpuId?: string;
  hardware?: Partial<Environment>;
  artifacts: [string | null, string | null];
  builds?: Record<string, string>;
  probe?: string;
  changes?: string[];
  areaNames?: string[];
  rows: InputRow[];
};

export function matches(id: string, a: Record<string, unknown>, b: Record<string, unknown>) {
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!isDeepStrictEqual(a[key], b[key]))
      throw Error(`${id} 的 ${key} 不匹配，${JSON.stringify(a[key])} 与 ${JSON.stringify(b[key])}`);
  }
}
export async function pairs(row: InputRow): Promise<[string | null, string][]> {
  if (row.queue) {
    const { progress }: { progress: Progress } = await Bun.file(
      join(row.queue, "queue.json"),
    ).json();
    return progress.complete.map(({ A, B }) => [A.dir, B.dir]);
  }
  if (row.idle) {
    const { rounds } = await Bun.file(join(row.idle, "environment.json")).json();
    return Array.from({ length: rounds }, (_, i) => [
      join(row.idle!, i + 1 + "-baseline"),
      join(row.idle!, i + 1 + "-candidate"),
    ]);
  }
  return row.pairs ?? [];
}
async function optional<T>(dir: string, name: string): Promise<T | undefined> {
  const file = Bun.file(join(dir, name));
  if (await file.exists()) return file.json();
}

// 多个本地构建都显示为 SNAPSHOT，版本字符串不能识别实际加载的代码。
function checkArtifacts(plan: Manifest) {
  let probe: Buffer | undefined;
  const builds = new Map<string, Buffer>();
  return async (dir: string, artifact?: string) => {
    if (plan.artifactType !== "mod") return;
    const installed = (name: string) => Bun.file(join(dir, "mods", name)).bytes();
    const test = await installed(
      plan.kind === "idle" ? "tickstride-tests.jar" : "tickstride-tests-srg.jar",
    );
    probe ??= plan.probe
      ? Buffer.from(await Bun.file(plan.probe).arrayBuffer())
      : Buffer.from(test.buffer, test.byteOffset, test.byteLength);
    if (!probe.equals(test)) throw Error(dir + " 与同组其他进程的探针 JAR 不同");
    if (!artifact) return;
    const file = plan.builds?.[artifact];
    if (!file) throw Error("缺少 " + artifact + " 的正式构建路径，请填写 builds");
    let expected = builds.get(artifact);
    if (!expected) {
      expected = Buffer.from(await Bun.file(file).arrayBuffer());
      builds.set(artifact, expected);
    }
    const jar = await installed(plan.kind === "idle" ? "tickstride.jar" : basename(file));
    if (!expected.equals(jar)) throw Error(dir + " 的 Tickstride JAR 与 " + artifact + " 不同");
  };
}

// 阶段探针可以少采 JVM 字段。机器、堆和资源限制沿用计时条件。
export function recordingHost(env: Environment) {
  const {
    java,
    javaArch: _arch,
    processors: _processors,
    gc: _gc,
    manualFields: _manual,
    ...host
  } = env;
  return { ...host, java: java?.replace(/^Temurin /, "Eclipse Adoptium ") };
}

export async function collect(plan: Manifest): Promise<Dataset> {
  const timed = await collectSeries(plan, "host");
  const rows = plan.rows.flatMap(({ recording, ...row }) =>
    recording ? [{ ...row, ...recording, queue: undefined }] : [],
  );
  if (!rows.length) return timed;
  const recorded = await collectSeries({ ...plan, rows }, "recording");
  const input = (set: Dataset) => ({
    game: set.game,
    loader: set.loader,
    loaderVersion: set.loaderVersion,
    ...set.input,
    measurement: undefined,
  });
  matches(plan.id, input(timed), input(recorded));
  matches(
    plan.id,
    recordingHost(timed.environments.host),
    recordingHost(recorded.environments.recording),
  );
  timed.environments.recording = recorded.environments.recording;
  for (const { id, baseline, candidate, order, mods } of recorded.rows) {
    const row = timed.rows.find((r) => r.id === id)!;
    const config = (side?: Side) =>
      side?.settings.filter((s) => s.startsWith("-Dtickstride.worldgen."));
    matches(
      id,
      { mods, power: candidate.runs[0].power, a: config(baseline), b: config(candidate) },
      {
        mods: row.mods,
        power: row.candidate.runs[0].power,
        a: config(row.baseline),
        b: config(row.candidate),
      },
    );
    row.recording = { method: rows.find((r) => r.id === id)!.method, baseline, candidate, order };
  }
  return timed;
}

async function collectSeries(plan: Manifest, envId: "host" | "recording"): Promise<Dataset> {
  const {
    rows,
    artifacts,
    machineId,
    hardware,
    cpuId,
    gpuId,
    areaNames,
    changes = [],
    id,
    module,
    scenario,
    kind,
    title,
    date,
    pack,
    component,
    method,
    selection,
    source,
    comparison,
    artifactType,
    implementation,
    failures,
  } = plan;
  const recordings = new Map<string, Run>();
  let set: Dataset | undefined;
  const verify = checkArtifacts(plan);
  const manualFields = new Set<string>();
  for (const spec of rows) {
    const dirs = await pairs(spec);
    if (!dirs.length) throw Error(spec.id + " 没有已完成的测量");
    const inputs = dirs
      .flat()
      .filter((d): d is string => !!d)
      .map((d) => resolve(d));
    if (new Set(inputs).size !== inputs.length) throw Error(spec.id + " 重复使用同一报告目录");
    const sides: Side[] = artifacts.map((artifact) => ({
      artifact: artifact ?? undefined,
      settings: [],
      runs: [],
    }));
    let mods: Record<string, string> | undefined;
    let common: Record<string, unknown> | undefined;
    for (const [index, pair] of dirs.entries()) {
      for (const [slot, dir] of pair.entries()) {
        if (!dir) continue;
        const meta: LocalMeta = await Bun.file(join(spec.idle ?? dir, "environment.json")).json();
        if (spec.idle) meta.resources = await optional(dir, "resources.json");
        const vm = await optional<VMInfo>(dir, "runtime.json");
        const {
          power,
          manualFields: manual,
          ...env
        } = snapshot(meta, machineId, vm, { cpuId, gpuId, ...hardware });
        for (const name of manual ?? []) manualFields.add(name);
        const side = sides[slot];
        const run: Run = {
          environmentId: envId,
          pair: index + 1,
          started: meta.resources?.started ?? meta.started,
          power,
          toolRevision: meta.commit?.slice(0, 7),
          dirty: meta.dirty,
        };
        const props = await Bun.file(join(spec.idle ?? dir, "server.properties")).text();
        const setting = (key: string) =>
          props.match(new RegExp("^" + key + "=(.*)$", "m"))?.[1]?.trim();
        const view = setting("view-distance"),
          simulation = setting("simulation-distance");
        const input: Dataset["input"] = {
          view: view ? +view : undefined,
          simulation: simulation ? +simulation : undefined,
          measurement: plan.kind,
          warmup: "",
        };
        let installed: Record<string, string>;
        let returns: Record<string, number[]> | undefined;
        if (plan.kind === "idle") {
          const sample: Result = await Bun.file(join(dir, "metrics.json")).json();
          installed = (await Bun.file(join(dir, "ticks.json")).json()).mods;
          run.idle = {
            mspt: sample.mspt.mean,
            p99: sample.mspt.p99,
            interval: sample.interval.mean,
            over50: sample.over50,
          };
          input.warmup = (meta as LocalMeta & { warmup: number }).warmup + " Tick";
          input.measurement = sample.ticks + " Tick";
        } else if (plan.kind === "queries") {
          const data = await Bun.file(join(dir, "queries.json")).json();
          installed = data.mods;
          if (meta.scenario?.seed !== undefined && String(meta.scenario.seed) !== String(data.seed))
            throw Error(dir + " 报告与实例种子不符");
          input.seed = String(data.seed);
          input.world = meta.scenario?.amplified ? "放大" : "默认";
          input.warmup = "每项预热 2 次，计时 3 次";
          if (plan.artifactType === "mod") {
            returns = queryReturns(dir, data.samples);
          }
          run.samples = Object.fromEntries(
            Object.entries(data.samples as NonNullable<Run["samples"]>).map(
              ([key, { operations, ns }]) => [key, { operations, ns }],
            ),
          );
        } else {
          const data: WorldgenResult = await Bun.file(join(dir, "worldgen.json")).json();
          installed = data.mods;
          if (meta.scenario?.seed !== undefined && String(meta.scenario.seed) !== String(data.seed))
            throw Error(dir + " 报告与实例种子不符");
          input.seed = String(data.seed);
          input.world = data.amplified ? "放大" : "默认";
          input.areas = await areas(dir, data, areaNames);
          input.side = 6;
          input.border = 2;
          input.warmup = "首个区域预热，计时不含预热";
          input.measurement = data.timing ? "纯计时" : "阶段录制";
          if (!changes.includes("scheduler")) input.mode = data.mode ?? "forge";
          if (artifactType === "mod") {
            if (data.mode !== "forge" || data.aquifer !== "vanilla" || data.experiments?.length)
              throw Error(dir + " 启用了测试模组的实验优化");
            if (data.timing !== (envId === "host"))
              throw Error(dir + " 请将纯计时和阶段录制分开导入");
          }
          if (envId === "host") {
            run.readyNs = data.readyNs;
            run.batchNs = data.batchNs;
          }
          if (installed.c2meforge) run.generationWorkers = await workers(dir);
          if (!data.timing) {
            recordings.set(join(resolve(dir), "generation.jfr"), run);
            if (meta.args?.includes("-Dts.trace=true")) {
              run.structureQueries = await structureQueries(dir, input.areas);
              if (!run.structureQueries) throw Error(dir + " 缺少旧选址记录 columns.tsv");
            }
          }
        }
        const { forge, minecraft, tickstride, tickstride_tests: _, ...others } = installed;
        const target = { game: minecraft, loader: "forge", loaderVersion: forge };
        if (!set)
          set = {
            id,
            module,
            scenario,
            kind,
            title,
            date,
            pack,
            component,
            method,
            selection,
            source,
            comparison,
            artifactType,
            implementation,
            failures,
            ...target,
            input,
            version: 1,
            rows: [],
            environments: { [envId]: env },
          };
        else {
          matches(
            spec.id,
            { game: set.game, loader: set.loader, loaderVersion: set.loaderVersion, ...set.input },
            { ...target, ...input },
          );
          matches(spec.id, set.environments[envId], env);
        }
        if (plan.kind !== "idle" && meta.scenario?.pack !== plan.pack?.id)
          throw Error(spec.id + " 的整合包与清单不符");
        if (plan.artifactType === "mod" && !!side.artifact !== !!tickstride)
          throw Error(spec.id + " 的 Tickstride 加载状态与清单不符");
        await verify(dir, side.artifact);
        if (mods) matches(spec.id, mods, others);
        else mods = others;
        const settings = (meta.args ?? [])
          .filter((arg) =>
            /^-Dtickstride\.(?:worldgen\.[a-z]+|aquifer|scheduler|sky|layers|bands|decoration|columns|heights|cells|edges|veins|placement|gradient|reach|lazy|flora|tags|audit|detail|traceQueries|samples|structures|verifyNoise|verifySurface|verifyCarvers)=[\w.-]+$/.test(
              arg,
            ),
          )
          .sort();
        const fixed = {
          power,
          agents: meta.args?.filter(
            (arg) => arg.startsWith("-javaagent:") || arg.startsWith("-Dts."),
          ),
          settings: settings.filter(
            (arg) => !changes.includes(arg.slice("-Dtickstride.".length).split("=")[0]),
          ),
          samples: operations(run),
          returns,
          spawn: plan.kind === "queries" ? meta.snapshot : undefined,
          config: meta.scenario?.config,
        };
        if (envId === "host" && artifactType === "mod" && fixed.agents?.length)
          throw Error(dir + " 的额外探针只能用于阶段录制");
        if (common) matches(spec.id + " " + dir, common, fixed);
        else common = fixed;
        if (side.runs.length) matches(spec.id, { settings: side.settings }, { settings });
        side.settings = settings;
        side.runs.push(run);
      }
    }
    const { label, optimizers, notes, verification = [], singleRunReason } = spec;
    if (sides[0].runs.length && sides[0].runs.length !== sides[1].runs.length)
      throw Error(spec.id + " 同时包含成对和单侧实测，请分行导出");
    const order =
      spec.order ??
      dirs.map(([a], i) => (!a ? "B" : (spec.queue || spec.idle) && i % 2 ? "BA" : "AB"));
    if (
      order.length !== dirs.length ||
      order.some((s, i) => (dirs[i][0] ? s !== "AB" && s !== "BA" : s !== "B"))
    )
      throw Error(spec.id + " 启动顺序与实际轮数或组别不符");
    set!.rows.push({
      id: spec.id,
      label,
      optimizers,
      notes,
      singleRunReason,
      verification,
      order,
      mods: mods!,
      baseline: sides[0].runs.length ? sides[0] : undefined,
      candidate: sides[1],
    });
  }
  if (!set) throw Error("清单中没有实验");
  if (manualFields.size) set.environments[envId].manualFields = [...manualFields];
  await readStages(recordings, set.input.areas ?? []);
  for (const [file, run] of recordings) if (!run.stages) throw Error(file + " 缺少阶段事件");
  return set;
}
const operations = (run: Run) =>
  run.samples &&
  Object.fromEntries(Object.entries(run.samples).map(([id, s]) => [id, s.operations]));

function queryReturns(dir: string, samples: Record<string, { ns: number[]; results: number[] }>) {
  const values: Record<string, number[]> = {};
  for (const [key, sample] of Object.entries(samples)) {
    if (!sample.ns.length || sample.results?.length !== sample.ns.length)
      throw Error(dir + " 缺少 " + key + " 的逐批返回值");
    values[key] = sample.results;
  }
  return values;
}
