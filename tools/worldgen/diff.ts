import { basename, join, resolve } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import type { WorldgenResult } from "../worldgen-report";
import { localReport, offline } from "./offline";

type Result = {
  chunks: number;
  differences: number;
  remaining: number;
  variable: number;
  fields: Record<string, { checked: number; changed: number }>;
};

export async function snapshotInputs(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { added: { type: "string", multiple: true } },
  });
  if (positionals.length < 2)
    throw Error("用法：diff [--added tickstride] 候选目录 主基准目录 [重复基准目录…]");
  const [candidate, ...paths] = positionals.map((dir) => resolve(dir));
  const baselines = [...new Set(paths)];
  if (baselines.slice(1).includes(candidate)) throw Error("重复基准包含候选目录");
  const load = async (dir: string) => {
    const run: WorldgenResult = await Bun.file(join(dir, "worldgen.json")).json();
    if (run.timing) throw Error("纯计时没有区块快照 " + dir);
    return run;
  };
  const run = await load(candidate);
  const fixed = { ...run.mods };
  const added: Record<string, string> = {};
  for (const id of values.added ?? []) {
    if (["minecraft", "forge", "tickstride_tests"].includes(id))
      throw Error("游戏、Loader 和探针须相同 " + id);
    if (!Object.hasOwn(fixed, id)) throw Error("候选未新增该模组 " + id);
    added[id] = fixed[id];
    delete fixed[id];
  }
  for (const dir of baselines) {
    const base = await load(dir);
    if (String(base.seed) !== String(run.seed) || !!base.amplified !== !!run.amplified)
      throw Error("快照种子或世界类型不同 " + dir);
    if (!!base.sites !== !!run.sites) throw Error("快照区域不同 " + dir);
    if (!isDeepStrictEqual(base.mods, fixed)) throw Error("快照模组版本不同 " + dir);
  }
  return {
    candidate,
    baselines,
    ...(values.added && { added }),
    sites: !!run.sites,
    seed: String(run.seed),
    amplified: !!run.amplified,
  };
}

export function diffReport(input: Awaited<ReturnType<typeof snapshotInputs>>, result: Result) {
  const { candidate, baselines, seed, amplified } = input;
  const { chunks, differences, remaining, variable, fields } = result;
  const lines = [
    "# 世界生成快照对照",
    "",
    `种子 ${seed}，${amplified ? "放大" : "默认"}世界，${chunks} 个目标区块。`,
    "",
    "- 候选 " + basename(candidate),
    "- 主基准 " + basename(baselines[0]),
  ];
  if (input.added)
    lines.push(
      "- 候选加装 " +
        Object.entries(input.added)
          .map(([id, version]) => id + " " + version)
          .join("、"),
    );
  if (baselines.length > 1)
    lines.push(
      "- 重复基准 " +
        baselines
          .slice(1)
          .map((dir) => basename(dir))
          .join("、"),
    );
  lines.push(
    "",
    "## 与主基准的差异",
    "",
    "| 字段 | 共同采集区块 | 差异区块 |",
    "| --- | ---: | ---: |",
    ...Object.entries(fields).map(([k, v]) => `| ${k} | ${v.checked} | ${v.changed} |`),
    "",
    `最终方块状态差异 ${differences} 处。`,
  );
  if (baselines.length > 1)
    lines.push(
      "",
      `重复基准在相同坐标复现 ${differences - remaining} 处，剩余 ${remaining} 处。其中基准状态固定的有 ${remaining - variable} 处，基准也有变化的有 ${variable} 处。`,
    );
  lines.push("", "世界坐标和双方的状态 ID 见 [remaining.tsv](remaining.tsv)。");
  return lines.join("\n");
}

type Inputs = Awaited<ReturnType<typeof snapshotInputs>>;

export async function compareSnapshots(inputs: Inputs[], signal: AbortSignal) {
  const root = await localReport("diff");
  const dirs = inputs.map((_, i) => (inputs.length === 1 ? root : join(root, String(i + 1))));
  if (inputs.length > 1) await Bun.write(join(root, "batch.json"), JSON.stringify(dirs));
  for (const [i, input] of inputs.entries())
    await Bun.write(join(dirs[i], "inputs.json"), JSON.stringify(input, null, 2));
  await offline("diffWorldgen", root, signal);
  return Promise.all(
    dirs.map(async (dir, i) => {
      const result: Result = await Bun.file(join(dir, "summary.json")).json();
      const report = diffReport(inputs[i], result);
      await Bun.write(join(dir, "report.md"), report + "\n");
      return { dir, result, report };
    }),
  );
}

export async function diff(args: string[], signal: AbortSignal) {
  const [out] = await compareSnapshots([await snapshotInputs(args)], signal);
  console.log(out.dir + "\n" + out.report);
}
