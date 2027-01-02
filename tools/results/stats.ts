import type { Row, SummaryRow } from "./model";

export const sum = (xs: number[]) => xs.reduce((total, value) => total + value, 0);
export const mean = (xs: number[]) => sum(xs) / xs.length;
export const change = (a: number, b: number) => 100 * (b / a - 1);

export function requireSamples(row: Row) {
  const count = row.candidate.runs.length;
  if (row.baseline && row.baseline.runs.length !== count)
    throw Error(row.id + " 的对照组与实验组轮数不同");
  if (count === 1 && row.singleRunReason?.trim()) return;
  if (count < 3)
    throw Error(row.id + " 公开实测至少需要三轮，难以复测的单次记录请填写 singleRunReason");
  if (row.singleRunReason) throw Error(row.id + " 已有多轮实测，请移除 singleRunReason");
}

export function sampleLabel(row: Pick<SummaryRow, "count" | "baselineCount">) {
  if (row.count === 1) return "单次实测";
  return (row.baselineCount ? "各 " : "") + row.count + " 轮均值";
}
