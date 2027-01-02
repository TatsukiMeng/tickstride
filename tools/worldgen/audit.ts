import { basename, join, resolve } from "node:path";
import { collect, pairs, type Manifest } from "../results/export";
import { amount, percent, readings } from "../results/metrics";
import type { Row, Side } from "../results/model";
import { compareSnapshots, snapshotInputs } from "./diff";
import { localReport } from "./offline";
import { order } from "./pairs";
import { fatalGeneration } from "./run";
import { inspect } from "./save";

export function checkLogs(dir: string, log: string, debug: string, side: Side, c2me: boolean) {
  const problem =
    fatalGeneration.exec(log) ??
    /OutOfMemoryError|failed to (?:save|read|write|load) chunk|Exception loading chunk|server thread stalled/i.exec(
      log,
    );
  if (problem) throw Error(dir + " 服务端异常 " + problem[0]);
  if (
    !log.includes("Tickstride 世界生成采样完成") ||
    log.lastIndexOf("All dimensions are saved") < log.lastIndexOf("Tickstride 世界生成采样完成")
  )
    throw Error(dir + " 缺少采样完成或停服保存记录");
  const mixins = new Set(
    [...debug.matchAll(/Mixing (\w+\.\w+) from tickstride\.mixins\.json/g)].map((m) => m[1]),
  );
  const applied = new Set([...mixins].map((name) => name.split(".")[0]));
  const enabled = (key: string) =>
    !!side.artifact && !side.settings.includes("-Dtickstride.worldgen." + key + "=false");
  for (const key of ["columns", "biomes", "blocks"]) {
    if (applied.has(key) !== enabled(key))
      throw Error(dir + " 的 " + key + " 注入与开关不符，请查 logs/debug.log");
  }
  if (c2me && mixins.has("columns.CompiledTreeMixin") !== enabled("columns"))
    throw Error(dir + " 的 C2ME 编译树注入与单列开关不符");
  return [...applied].sort();
}

type Snapshot = Awaited<ReturnType<typeof compareSnapshots>>[number];
export function snapshotFields(
  settings: string[],
  { dir, result }: Pick<Snapshot, "dir" | "result">,
  expected: number,
) {
  const fields = ["biomes", "structures"];
  if (settings.includes("-Dtickstride.verifySurface=true")) fields.push("surface");
  if (settings.includes("-Dtickstride.verifyCarvers=true")) fields.push("carvers");
  if (settings.includes("-Dtickstride.verifyNoise=true"))
    fields.push("noise", "noiseHeights", "noisePost");
  for (const key of fields) {
    const observed = result.fields[key];
    if (observed?.checked !== expected)
      throw Error(
        dir + " 缺少 " + key + " 的完整快照，覆盖 " + (observed?.checked ?? 0) + "/" + expected,
      );
    if (observed.changed)
      throw Error(dir + " 的 " + key + " 有 " + observed.changed + " 个区块不同，见 report.md");
  }
  return fields;
}

async function verifyReopen(
  row: Row,
  dir: string,
  origins: string[],
  plan: Manifest,
  signal: AbortSignal,
) {
  const meta = await Bun.file(join(dir, "environment.json")).json();
  const source = origins.find((origin) => resolve(origin, "world") === resolve(meta.snapshot));
  if (!source) throw Error(dir + " 的重进来源不在本行的候选进程中");
  const file = plan.builds![row.candidate.artifact!];
  const actual = await Bun.file(join(dir, "mods", basename(file))).bytes();
  if (
    !Buffer.from(await Bun.file(file).arrayBuffer()).equals(actual) ||
    (await Bun.file(join(dir, "mods", "tickstride-tests-srg.jar")).exists())
  )
    throw Error(dir + " 重进副本更换了正式 JAR 或还带有测试探针");
  const log = await Bun.file(join(dir, "console.log")).text();
  const version = (await Bun.file(join(source, "worldgen.json")).json()).mods.tickstride;
  if (!log.includes("Tickstride " + version + "\n") || !log.includes("All dimensions are saved"))
    throw Error(dir + " 未确认重进版本与保存");
  const result = Bun.file(join(dir, "reopen.json"));
  if (await result.exists()) {
    const check = await result.json();
    if (!check.passed || check.checked !== 12 || resolve(check.source) !== resolve(source))
      throw Error(dir + " 重进抽查未通过");
    return check.report as string;
  }
  // 旧副本只有控制台日志和世界，按原来的 12 个位置离线读取。
  const report = await inspect([resolve(source), resolve(dir)], signal);
  if (Object.values(report.changes!).some((items) => items.length))
    throw Error(report.dir + " 重进存档有差异");
  return report.dir;
}

export async function auditWorldgen(plan: Manifest, signal: AbortSignal) {
  // 队列可能仍在追加完整对，核对和导出使用同一份目录列表。
  const sources = await Promise.all(
    plan.rows.map(async (spec) => {
      if (!spec.queue) return spec;
      const dirs = await pairs(spec);
      return {
        ...spec,
        queue: undefined,
        pairs: dirs,
        order: dirs.map((_, i) => order(i).join("")),
      };
    }),
  );
  const data = await collect({ ...plan, rows: sources });
  const dir = await localReport("audit");
  console.log("复核目录 " + dir);
  const records = [];
  const comparisons = [];
  const reloads: Record<string, string> = {};
  for (const [index, spec] of sources.entries()) {
    const row = data.rows[index];
    const runs = spec.pairs!;
    const sets = [
      { series: row, dirs: runs, mode: plan.kind },
      ...(row.recording
        ? [{ series: row.recording, dirs: spec.recording!.pairs, mode: "recording" }]
        : []),
    ];
    row.verification = [];
    for (const { series, dirs, mode } of sets) {
      for (const [pair, paths] of dirs.entries()) {
        for (const [slot, path] of paths.entries()) {
          if (!path) continue;
          signal.throwIfAborted();
          const side = slot === 0 ? series.baseline! : series.candidate;
          const flags = side.settings;
          if (
            mode !== "recording" &&
            (flags.some((f) => !f.startsWith("-Dtickstride.worldgen.")) ||
              (await Bun.file(join(path, "generation.jfr")).exists()))
          )
            throw Error(path + " 的纯计时混入诊断项");
          const log = await Bun.file(join(path, "console.log")).text();
          const debug = await Bun.file(join(path, "logs/debug.log")).text();
          const components = checkLogs(path, log, debug, side, !!row.mods.c2meforge);
          const run = side.runs[pair];
          if (
            mode === "recording" &&
            flags.includes("-Dtickstride.traceQueries=true") &&
            !run.structureQueries
          )
            throw Error(path + " 没有高度或整列查询事件");
          records.push({
            row: row.id,
            mode,
            pair: pair + 1,
            side: slot ? "B" : "A",
            path,
            components,
            workers: run.generationWorkers,
          });
        }
      }
    }
    if (row.candidate.artifact) row.verification.push("Tickstride 已加载");
    if (row.recording)
      for (const [a, b] of spec.recording!.pairs) {
        const added = plan.artifacts[0] === null ? ["--added", "tickstride"] : [];
        comparisons.push({ row, input: await snapshotInputs([...added, b, a]) });
      }
    if (plan.kind === "queries" && row.baseline) row.verification.push("返回值汇总一致");
    if (spec.reopen)
      reloads[row.id] = await verifyReopen(
        row,
        spec.reopen,
        runs.map((pair) => pair[1]!),
        plan,
        signal,
      );
  }
  const snapshots = [];
  if (comparisons.length) {
    const diffs = await compareSnapshots(
      comparisons.map((c) => c.input),
      signal,
    );
    const expected = data.input.side! ** 2 * data.input.areas!.length;
    for (const [i, diff] of diffs.entries()) {
      const { row } = comparisons[i];
      const checked = snapshotFields(row.recording!.candidate.settings, diff, expected);
      snapshots.push({
        row: row.id,
        dir: diff.dir,
        checked,
        chunks: diff.result.chunks,
        blockDifferences: diff.result.differences,
      });
      if (!row.verification.some((label) => label.endsWith("结构一致")))
        row.verification.push(
          checked.includes("noise") ? "地形、群系和结构一致" : "群系和结构一致",
        );
    }
  }
  const lines = [
    "# " + data.title + " · 离线复核",
    "",
    `${records.length} 个进程，${snapshots.length} 对快照。`,
    "",
    "| 组合 | 指标 | A | B | 耗时变化 | B 更快 |",
    "| --- | --- | ---: | ---: | ---: | ---: |",
  ];
  for (const row of data.rows) {
    row.verification.push("保存完成");
    if (reloads[row.id]) row.verification.push("重进抽查通过");
    for (const m of readings(data, row))
      lines.push(
        `| ${row.label} | ${m.label} | ${amount(m.before, m.unit)} | ${amount(m.after, m.unit)} | ${percent(m.percent)} | ${m.lowerCount === undefined ? "—" : m.lowerCount + "/" + row.candidate.runs.length} |`,
      );
  }
  await Bun.write(
    join(dir, "evidence.json"),
    JSON.stringify({ records, snapshots, reloads }, null, 2),
  );
  await Bun.write(join(dir, "dataset.json"), JSON.stringify(data, null, 2) + "\n");
  const report = lines.join("\n");
  await Bun.write(join(dir, "report.md"), report + "\n");
  console.log(report);
  return data;
}

export async function audit(args: string[], signal: AbortSignal) {
  if (!args.length) throw Error("用法：audit 本机清单.json [其他清单…]");
  for (const file of args) {
    const plan: Manifest = await Bun.file(file).json();
    if (plan.artifactType !== "mod" || plan.kind === "idle")
      throw Error("请选择正式模组的世界生成或组件查询清单");
    await auditWorldgen(plan, signal);
  }
}
