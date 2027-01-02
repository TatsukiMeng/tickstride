import { resolve } from "node:path";
import { change, mean } from "../results/stats";
import type { Manifest } from "../results/export";
import { scenario } from "./options";
import { type Comparison, type Progress, order, requestedCount } from "./pairs";
import type { Environment, Runtime } from "./run";

type SetInput = Pick<
  Manifest,
  "id" | "title" | "source" | "selection" | "pack" | "areaNames" | "failures"
> & {
  kind: "generation" | "queries";
  sites?: boolean;
  recording?: string[];
  component?: "columns" | "biomes" | "blocks";
  rows: {
    id: string;
    label: string;
    mods?: string[];
    config?: string;
    optimizers?: string[];
    notes?: string;
  }[];
};
export type MatrixInput = Pick<Manifest, "machineId" | "cpuId" | "gpuId" | "hardware"> & {
  build?: { revision: string; jar: string; probe: string };
  date?: string;
  pairs?: number;
  seed?: string;
  amplified?: boolean;
  datasets: SetInput[];
};
type Job = {
  set: string;
  row: string;
  kind: "timing" | "recording" | "queries";
  component?: string;
  groups: Comparison;
  progress: Progress<{ dir: string; ready?: number; full?: number }>;
  snapshot?: string;
};
export type Matrix = {
  manifests: Manifest[];
  jobs: Job[];
};
export type State = Matrix & {
  environment: Environment;
  probe: string;
  installations: Record<string, Runtime["installation"]>;
};

const multi = ["columns", "biomes", "blocks"];
const diagnostic = [
  "--detail",
  "--trace-queries",
  "--structures",
  "--samples",
  "--verify-noise",
  "--verify-carvers",
  "--verify-surface",
];

export function expand(input: MatrixInput, revision: string, file: string): Matrix {
  const goal = requestedCount(String(input.pairs ?? 3));
  const { machineId, cpuId, gpuId, hardware } = input;
  if (input.build && (!input.build.revision || !input.build.probe))
    throw Error("指定构建需要 revision、jar 和 probe");
  const jobs: Job[] = [];
  const jar = resolve(file);
  const ids = new Set<string>();
  const manifests = input.datasets.map((dataset): Manifest => {
    const { kind, id, pack, source, title, selection, areaNames, failures, recording, component } =
      dataset;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw Error("数据集 ID 使用小写字母、数字与短横线 " + id);
    if (ids.has(id) || !dataset.rows.length) throw Error("数据集 ID 重复或缺少组合 " + id);
    ids.add(id);
    const local = kind === "queries";
    if ((local && (recording || dataset.sites)) || (!local && (kind !== "generation" || component)))
      throw Error(id + " 的测量方式和参数不匹配");
    if (component && !multi.includes(component)) throw Error("未知组件 " + component);
    if (recording?.some((flag) => !diagnostic.includes(flag)))
      throw Error("阶段录制可选 " + diagnostic.join("、"));
    const off = component ? [component] : multi;
    const seen = new Set<string>();
    const rows = dataset.rows.map(
      ({ id: row, label, optimizers = [], mods = [], config, notes }) => {
        if (seen.has(row)) throw Error("组合 ID 重复 " + row);
        seen.add(row);
        const shared = [
          ...(input.seed !== undefined ? ["--seed", String(input.seed)] : []),
          ...(input.amplified ? ["--amplified"] : []),
          ...(dataset.sites ? ["--sites"] : []),
          ...(pack ? ["--pack", pack.id] : []),
          ...(config ? ["--config", config] : []),
          ...mods.map((p) => resolve(p)),
        ];
        const push = (kind: Job["kind"], flags: string[]) => {
          const timed = kind === "timing";
          const args = [...flags, ...shared];
          const A = scenario(local ? ["--disable", off.join(","), ...args, jar] : args, timed);
          const B = scenario([...args, jar], timed);
          jobs.push({
            set: id,
            row,
            kind,
            groups: { A, B },
            component,
            progress: { goal, complete: [] },
          });
        };
        push(local ? "queries" : "timing", []);
        if (recording) push("recording", recording);
        return { id: row, label, optimizers, notes, verification: [] };
      },
    );
    return {
      id,
      title,
      source,
      selection,
      pack,
      areaNames,
      failures,
      kind,
      component,
      machineId,
      cpuId,
      gpuId,
      hardware,
      module: "worldgen",
      scenario: local ? "queries" : dataset.sites ? "sites" : "generation",
      date: input.date ?? new Date().toISOString().slice(0, 10),
      artifactType: "mod",
      implementation: "Java",
      builds: { [revision]: jar },
      artifacts: [local ? revision : null, revision],
      changes: local ? off.map((k) => "worldgen." + k) : [],
      comparison: local
        ? [
            component
              ? "关闭 " +
                { columns: "单列复用", biomes: "群系优化", blocks: "方块访问优化" }[component]
              : "三项优化全关",
            component ? "默认开启" : "三项优化全开",
          ]
        : [pack ? "原包" : "加装前", "加装 Tickstride 后"],
      method: local
        ? "两侧安装同一份正式模组并复用相同出生区。每项预热两批，计时三批，先按进程取均值。"
        : "固定种子和四处区域，每轮预热后计时。两侧交替启动独立服务端。",
      rows,
    };
  });
  if (!jobs.length) throw Error("清单没有测量任务");
  return { jobs, manifests };
}

const labels = { timing: "纯计时", recording: "阶段录制", queries: "组件查询" };
export function remaining(job: Job) {
  const pairs = job.progress.goal - job.progress.complete.length;
  return pairs * 2 + Number(pairs > 0 && job.kind === "queries" && !job.snapshot);
}
export function describeMatrix(matrix: Matrix, only?: string) {
  const jobs = matrix.jobs.filter((job) => !only || job.kind === only);
  if (!jobs.length) throw Error("清单中没有 " + only + " 测量");
  const lines = jobs.map((job) => {
    const {
      progress: p,
      groups: { A, B },
    } = job;
    const flags = B.flags
      .filter((f) => !f.includes(".timing="))
      .map((f) => f.replace("-Dtickstride.", "").replace("=true", ""));
    const command = [
      A.pack,
      job.kind === "queries" ? "A 关闭 " + (job.component ?? multi.join("、")) : undefined,
      ...flags,
      A.config,
      ...A.mods.filter((f) => f !== B.mods.at(-1)),
    ]
      .filter(Boolean)
      .join(" ");
    const state = [p.current && "执行 " + p.current + " " + p.started, p.failure]
      .filter(Boolean)
      .join("，");
    const results =
      job.kind === "timing" && p.complete.length
        ? (["ready", "full"] as const)
            .map((key) => {
              const a = mean(p.complete.map((pair) => pair.A[key]!)),
                b = mean(p.complete.map((pair) => pair.B[key]!));
              return (
                (key === "ready" ? "就绪" : "FULL") +
                " " +
                a.toFixed(3) +
                " / " +
                b.toFixed(3) +
                " s（" +
                change(a, b).toFixed(2) +
                "%）"
              );
            })
            .join("，")
        : "";
    return `${job.set} / ${job.row} · ${labels[job.kind]} · 已完成 ${p.complete.length}/${p.goal} 对，剩余 ${remaining(job)} 次启动${state ? "，" + state : ""} ${command} ${results}`.trim();
  });
  const { seed, amplified, mods } = matrix.jobs[0].groups.B;
  return [
    `种子 ${seed}，${amplified ? "放大" : "默认"}世界，构建 ${matrix.manifests[0].artifacts[1]}，${mods.at(-1)}`,
    ...lines,
    "合计需启动 " + jobs.reduce((sum, j) => sum + remaining(j), 0) + " 次",
  ].join("\n");
}

// 每个数据集只在所属组合全部完成后导出。AB、BA 描述执行顺序，路径始终按 A、B 排列。
export function completed(matrix: Matrix) {
  return matrix.manifests.flatMap((manifest) => {
    const jobs = matrix.jobs.filter((job) => job.set === manifest.id);
    if (jobs.some(remaining)) return [];
    const result = structuredClone(manifest);
    for (const job of jobs) {
      const row = result.rows.find((r) => r.id === job.row)!;
      const pairs = job.progress.complete.map(({ A, B }): [string, string] => [A.dir, B.dir]);
      const series = { pairs, order: pairs.map((_, i) => order(i).join("")) };
      if (job.kind === "recording") {
        const flags = job.groups.B.flags;
        const items = [
          flags.includes("-Dtickstride.verifyNoise=true")
            ? "噪声、地表与雕刻快照"
            : flags.includes("-Dtickstride.verifyCarvers=true")
              ? "地表与雕刻快照"
              : flags.includes("-Dtickstride.verifySurface=true")
                ? "地表快照"
                : undefined,
          flags.includes("-Dtickstride.detail=true") && "装饰和填充",
          flags.includes("-Dtickstride.traceQueries=true") && "高度与整列查询",
          flags.includes("-Dtickstride.structures=true") && "结构生成步骤",
          flags.includes("-Dtickstride.samples=true") && "CPU 采样",
        ].filter(Boolean);
        row.recording = {
          ...series,
          method: "独立录制区块阶段" + (items.length ? "，同时记录" + items.join("、") : "") + "。",
        };
      } else Object.assign(row, series);
    }
    return [result];
  });
}
