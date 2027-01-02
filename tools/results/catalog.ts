import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Dataset, Reading, Summary, Hardware, Reference, Series } from "./model";
import { requireSamples } from "./stats";
import { details, readings, workload, queries } from "./metrics";

const quote = (field: unknown) =>
  typeof field === "string" ? '"' + field.replaceAll('"', '""') + '"' : (field ?? "");
export function csv(set: Summary, rows = set.rows) {
  const fields = [
    "数据集",
    "日期",
    "MC",
    "加载器",
    "环境",
    "组合",
    "名称",
    "指标",
    "单位",
    ...set.comparison,
    "差值",
    "变化 (%)",
    "对照次数",
    "实验次数",
    "实验值较低的轮数",
    "统计方式",
    "单次原因",
  ];
  const records = rows.flatMap((r) =>
    r.readings.map((m) => [
      set.id,
      set.date,
      set.game,
      set.loader + " " + set.loaderVersion,
      r.environmentId,
      r.id,
      r.label,
      m.label,
      m.unit,
      m.before,
      m.after,
      m.difference,
      m.percent,
      r.baselineCount,
      r.count,
      m.lowerCount,
      r.count === 1 ? "单次实测" : "算术平均",
      r.singleRunReason,
    ]),
  );
  return encode([fields, ...records]);
}
const encode = (rows: unknown[][]) =>
  "\ufeff" + rows.map((row) => row.map(quote).join(",")).join("\r\n") + "\r\n";
export function runsCsv(set: Dataset, row: Dataset["rows"][number]) {
  const data: unknown[][] = [
    [
      "数据集",
      "环境",
      "组合",
      "对次",
      "组别",
      "工具",
      "产物",
      "工作负载",
      "指标",
      "序号",
      "工作量",
      "单位",
      "原值",
      "供电",
      "测量方式",
      "启动时间 (UTC)",
      "启动顺序",
    ],
  ];
  function append(series: Series, measurement: string) {
    for (const [index, side] of [series.baseline, series.candidate].entries())
      for (const run of side?.runs ?? []) {
        const add = (
          name: string,
          metric: string,
          seq: number | undefined,
          ops: number | undefined,
          unit: string,
          value: number,
        ) =>
          data.push([
            set.id,
            run.environmentId,
            row.id,
            run.pair,
            set.comparison[index],
            run.toolRevision,
            side?.artifact,
            name,
            metric,
            seq,
            ops,
            unit,
            value,
            run.power,
            measurement,
            run.started,
            series.order[run.pair - 1],
          ]);
        for (const key of ["batchNs", "readyNs"] as const)
          run[key]?.forEach((n, i) =>
            add(
              "区域 " + (i + 1),
              key,
              i + 1,
              key === "batchNs" ? workload(set).perArea : set.input.side! ** 2,
              "ns",
              n,
            ),
          );
        for (const [name, stage] of Object.entries(run.stages ?? {}))
          for (const [metric, n] of Object.entries(stage))
            add(
              name,
              metric,
              undefined,
              stage.count,
              metric.endsWith("Ns") ? "ns" : metric === "peak" ? "项" : "次",
              n,
            );
        for (const [name, covered] of Object.entries(run.areaCoveredNs ?? {}))
          covered.forEach((n, i) => add(name, "areaCoveredNs", i + 1, undefined, "ns", n));
        run.structurePlacements?.forEach(({ count, coveredNs }, i) => {
          add("结构放置", "count", i + 1, undefined, "次", count);
          add("结构放置", "coveredNs", i + 1, count, "ns", coveredNs);
        });
        run.structureQueries?.forEach((counts, i) => {
          for (const [key, value] of Object.entries(counts))
            add(
              "选址查询",
              key,
              i + 1,
              undefined,
              key === "distinctColumns" ? "个坐标" : key === "columnCells" ? "个单元" : "次",
              value,
            );
        });
        for (const [key, sample] of Object.entries(run.samples ?? {}))
          sample.ns.forEach((n, i) =>
            add(key, queries[key]?.id ?? key, i + 1, sample.operations, "ns", n),
          );
        for (const [key, n] of Object.entries(run.idle ?? {}))
          add(set.input.measurement, key, undefined, undefined, key === "over50" ? "次" : "ms", n);
      }
  }
  append(row, set.kind === "queries" ? "局部查询" : set.input.measurement);
  if (row.recording) append(row.recording, "阶段录制");
  return encode(data);
}
export async function buildCatalog(root: string, dest: string) {
  const file = (path: string, data: unknown) =>
    Bun.write(join(dest, "public", path), typeof data === "string" ? data : JSON.stringify(data));
  const read = async <T>(pattern: string): Promise<T[]> =>
    Promise.all(
      [...new Bun.Glob(pattern).scanSync({ cwd: root })]
        .sort()
        .map((f) => Bun.file(join(root, f)).json()),
    );
  const hardware = await read<Reference>("scenarios/hardware/*.json");
  const sources = await read<Dataset>("scenarios/*/results/*/*.json");
  for (const h of hardware) await file(`data/hardware/${h.id}.json`, h);
  const sets: Summary[] = [];
  const packs = new Map<string, Record<string, string>>();
  for (const set of sources) {
    if (
      set.artifactType !== "mod" ||
      (set.kind === "generation" && set.input.measurement !== "纯计时")
    )
      throw Error(set.id + " 的官网成绩需要正式 JAR 和独立计时");
    const { rows, environments, ...meta } = set;
    const base = "data/" + set.module + "/" + set.id + "/";
    const summary: Summary = {
      ...meta,
      jsonUrl: base + "all.json",
      csvUrl: base + "all.csv",
      environments: {},
      rows: [],
    };
    if (sets.some((s) => s.id === set.id)) throw Error("数据集 ID 重复 " + set.id);
    for (const [id, env] of Object.entries(environments)) {
      const url = base + "environment-" + id + ".json";
      const references = hardware
        .filter((h) => h.id === env.cpuId || h.id === env.gpuId)
        .map((h) => ({ label: h.title, url: `data/hardware/${h.id}.json` }));
      summary.environments[id] = {
        cpu: env.cpu,
        os: env.os,
        arch: env.collectorArch,
        memoryBytes: env.memoryBytes,
        url,
      };
      await file(url, { environment: env, references } satisfies Hardware);
    }
    for (const row of rows) {
      requireSamples(row);
      const { id, label, optimizers, notes, verification, baseline, candidate, singleRunReason } =
        row;
      const detailUrl = base + "row-" + id + ".json";
      const csvUrl = base + "row-" + id + ".csv";
      const runsUrl = base + "runs-" + id + ".csv";
      const metrics: Reading[] = readings(set, row);
      if (summary.rows.some((r) => r.id === id)) throw Error(set.id + " 组合 ID 重复 " + id);
      const environmentId = candidate.runs[0].environmentId;
      if (!summary.environments[environmentId])
        throw Error(set.id + "/" + id + " 缺少环境 " + environmentId);
      const item = {
        id,
        label,
        optimizers,
        notes,
        singleRunReason,
        verification,
        count: candidate.runs.length,
        baselineCount: baseline?.runs.length ?? 0,
        artifact: candidate.artifact,
        environmentId,
        readings: metrics,
        detailUrl,
        csvUrl,
        runsUrl,
      };
      summary.rows.push(item);
      const detail = details(set, row);
      if (set.pack) {
        const key = "data/packs/" + set.pack.id + "-" + set.pack.version + ".json";
        if (!packs.has(key)) {
          packs.set(key, row.mods);
          await file(key, row.mods);
        }
        if (isDeepStrictEqual(packs.get(key), row.mods)) {
          detail.modsUrl = key;
          detail.row = { ...row, mods: {} };
        }
      }
      await file(detailUrl, detail);
      await file(runsUrl, runsCsv(set, row));
      await file(csvUrl, csv(summary, [item]));
    }
    await file(summary.jsonUrl, set);
    await file(summary.csvUrl, csv(summary));
    await Bun.write(join(dest, "sets", set.id + ".json"), JSON.stringify(summary));
    sets.push(summary);
  }
  return sets;
}
export function selected(sets: Summary[], picks: { set: string; rows: string[] }[]) {
  return picks.map((p) => {
    const set = sets.find((s) => s.id === p.set);
    if (!set) throw Error("首页引用的数据集不存在 " + p.set);
    const rows = p.rows.map((key) => {
      const row = set.rows.find((r) => r.id === key);
      if (!row) throw Error(p.set + " 缺少组合 " + key);
      return row;
    });
    return { ...set, rows };
  });
}
export function directory(sets: Summary[]) {
  return sets.map((set) => ({
    id: set.id,
    module: set.module,
    scenario: set.scenario,
    game: set.game,
    loader: set.loader,
    loaderVersion: set.loaderVersion,
    pack: set.pack,
    title: set.title,
    date: set.date,
    component: set.component,
    kind: set.kind,
    artifactType: set.artifactType,
    count: set.rows.length,
    workload: workload(set),
    environments: Object.values(set.environments),
  }));
}
export type Listing = ReturnType<typeof directory>[number];
