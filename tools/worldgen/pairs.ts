import { change, mean } from "../results/stats";
import { basename } from "node:path";
import { describeEvidence } from "../worldgen-report";
import { scenario, type Scenario } from "./options";
import type { runWorldgen } from "./run";

export type Group = "A" | "B";
type Measurement = Awaited<ReturnType<typeof runWorldgen>>;
export type Pair = Record<Group, Measurement>;
export type Comparison = Record<Group, Scenario>;
export type Progress<T = Measurement> = {
  goal: number;
  complete: Record<Group, T>[];
  elapsedSeconds?: number;
  current?: Group | "spawn";
  started?: string;
  failure?: string;
};

export function order(index: number): [Group, Group] {
  return index % 2 === 0 ? ["A", "B"] : ["B", "A"];
}

export function reportPaths(progress: Progress<{ dir: string }>) {
  return progress.complete
    .flatMap(({ A, B }, i) => [`第 ${i + 1} 对 A  ${A.dir}`, `第 ${i + 1} 对 B  ${B.dir}`])
    .join("\n");
}

export function requestedCount(value: string) {
  const count = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(count) || count < 1)
    throw Error("--pairs 需要正整数");
  return count;
}

export function comparison(args: string[]) {
  const at = args.indexOf("--vs");
  if (at < 0 || at !== args.lastIndexOf("--vs")) throw Error("用 --vs 分隔两组完整的实验参数");
  const left: string[] = [];
  let plan = false,
    reuse = false,
    goal = 3;
  for (let i = 0; i < at; i++) {
    const arg = args[i];
    if (arg === "--plan") plan = true;
    else if (arg === "--reuse") reuse = true;
    else if (arg === "--pairs" || arg.startsWith("--pairs=")) {
      const value = arg === "--pairs" ? args[++i] : arg.slice(8);
      goal = requestedCount(value);
    } else left.push(arg);
  }
  const A = scenario(left, true),
    B = scenario(args.slice(at + 1), true);
  if (A.seed !== B.seed || A.amplified !== B.amplified || A.pack !== B.pack)
    throw Error("两组须使用同一种子、世界类型与整合包");
  if (A.sites !== B.sites) throw Error("两组须使用相同区域，请核对 --sites");
  const sameInputs =
    A.config === B.config &&
    JSON.stringify(A.mods.toSorted()) === JSON.stringify(B.mods.toSorted());
  if (sameInputs && JSON.stringify(A.flags) === JSON.stringify(B.flags))
    throw Error("两组展开依赖后相同，无需启动");
  if (reuse && !sameInputs) throw Error("复用出生区需要相同的模组和配置");
  return { groups: { A, B }, goal, plan, reuse };
}

function inputs(groups: Comparison) {
  const labels = (["A", "B"] as const).map((g) => {
    const side = groups[g];
    const settings = side.flags
      .filter((f) => !f.includes(".timing="))
      .map((f) => f.replace("-Dtickstride.", "").replace("=true", ""));
    return (
      g +
      "  " +
      ([...settings, ...side.mods, side.config].filter(Boolean).join(" ") || "原版调度，无额外优化")
    );
  });
  return [
    `种子 ${groups.A.seed}，${groups.A.amplified ? "放大" : "默认"}世界，${groups.A.pack ?? "独立 Forge"}`,
    ...labels,
  ];
}

export function describe(groups: Comparison, goal: number, spawn: boolean, already = 0) {
  const remaining = goal - already;
  const sequence = Array.from({ length: Math.min(remaining, 6) }, (_, i) =>
    order(already + i).join(""),
  ).join("、");
  return [
    ...inputs(groups),
    `已完成 ${already}/${goal} 对，需启动 ${remaining * 2 + Number(spawn)} 次${spawn ? "（含准备出生区）" : ""}${remaining ? "，顺序 " + sequence + (remaining > 6 ? "…" : "") : ""}`,
  ].join("\n");
}

const pct = (n: number) => n.toFixed(2) + "%";
const pairedSeconds = (pairs: Pair[]) =>
  pairs.reduce((n, pair) => n + pair.A.seconds + pair.B.seconds, 0);

export const elapsed = (p: Progress) => p.elapsedSeconds ?? pairedSeconds(p.complete);

export function summary(pairs: Pair[], groups?: Comparison, elapsedSeconds?: number) {
  if (!pairs.length) return "没有完整对照";
  const lines = ["# 世界生成独立进程对照"];
  if (groups) lines.push("", ...inputs(groups).map((line) => "- " + line));
  if (elapsedSeconds) {
    const full = pairs.reduce((n, pair) => n + pair.A.full + pair.B.full, 0);
    lines.push(
      "",
      `队列累计 ${elapsedSeconds.toFixed(1)} s，完整配对用时 ${pairedSeconds(pairs).toFixed(1)} s。其中 FULL 计时合计 ${full.toFixed(3)} s，占队列用时的 ${pct((100 * full) / elapsedSeconds)}。`,
    );
  }
  for (const group of ["A", "B"] as const) {
    const evidence = new Set(pairs.map((pair) => describeEvidence(pair[group].evidence)));
    for (const detail of evidence)
      if (detail) lines.push("", group + " 组四批测量中" + detail + "。");
  }
  lines.push(
    "",
    "每项取四批合计秒数。变化为 B 相对 A 的用时变化，负值表示更快。",
    "",
    "| 对次 | 顺序 | A 就绪 | B 就绪 | 就绪变化 | A FULL | B FULL | FULL 变化 | 原始目录 A、B |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  );
  for (const [i, { A, B }] of pairs.entries())
    lines.push(
      `| ${i + 1} | ${order(i).join("")} | ${A.ready.toFixed(3)} | ${B.ready.toFixed(3)} | ${pct(change(A.ready, B.ready))} | ${A.full.toFixed(3)} | ${B.full.toFixed(3)} | ${pct(change(A.full, B.full))} | ${basename(A.dir)}、${basename(B.dir)} |`,
    );
  for (const k of ["ready", "full"] as const) {
    const diffs = pairs.map(({ A, B }) => change(A[k], B[k]));
    const range = (g: Group) => {
      const xs = pairs.map((pair) => pair[g][k]);
      const average = mean(xs);
      return {
        average,
        text: `${average.toFixed(3)} s（${Math.min(...xs).toFixed(3)}–${Math.max(...xs).toFixed(3)}）`,
      };
    };
    const a = range("A"),
      b = range("B");
    const low = Math.min(...diffs),
      high = Math.max(...diffs);
    lines.push(
      "",
      `${k === "ready" ? "就绪" : "FULL "}平均耗时变化 ${pct(change(a.average, b.average))}，A ${a.text}，B ${b.text}。逐对变化 ${pct(low)} 至 ${pct(high)}。${low < 0 && high > 0 ? "各对收益方向不一致。" : ""}`,
    );
  }
  if (pairs.length < 3) lines.push("", "初筛结果。常规对照至少三对。");
  return lines.join("\n");
}

export function estimate(complete: Pair[], goal: number, current?: Progress["current"]) {
  if (!complete.length || goal <= complete.length) return "";
  const [first, second] = order(complete.length);
  let seconds = pairedSeconds(complete) * (goal - complete.length);
  if (current === second) seconds -= complete.reduce((n, pair) => n + pair[first].seconds, 0);
  return "按完整对估算剩余 " + Math.round(seconds / complete.length) + " 秒";
}

export function status(p: Progress) {
  const { complete, current, goal } = p;
  const seconds = elapsed(p);
  const next = complete.length < goal ? order(complete.length)[0] : undefined;
  const active = current
    ? "，正在执行 " + current + "，开始于 " + p.started
    : next
      ? "，下次从 " + next + " 开始"
      : "";
  const eta = estimate(complete, goal, current);
  return `已完成 ${complete.length}/${goal} 对，累计 ${seconds.toFixed(1)} 秒${active}${eta ? "，" + eta : ""}${p.failure ? "\n上次停止原因 " + p.failure : ""}`;
}

// 只发布完整对。中断时保留各自原始目录，下次重新执行被打断的这一对。
export async function measurePairs<T>(
  p: Progress<T>,
  run: (group: Group) => Promise<T>,
  save: () => Promise<void>,
) {
  try {
    while (p.complete.length < p.goal) {
      const [first, second] = order(p.complete.length);
      const one = async (g: Group) => {
        p.current = g;
        p.started = new Date().toISOString();
        delete p.failure;
        await save();
        return run(g);
      };
      const x = await one(first);
      const y = await one(second);
      p.complete.push(first === "A" ? { A: x, B: y } : { A: y, B: x });
      delete p.current;
      delete p.started;
      await save();
    }
  } catch (error) {
    p.failure = (p.current ? p.current + " 组 " : "") + (error as Error).message;
    delete p.current;
    delete p.started;
    await save();
    throw error;
  }
}
