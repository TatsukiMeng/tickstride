import type { Row, Series, SummaryRow } from "./model";

export const sum = (xs: number[]) => xs.reduce((total, value) => total + value, 0);
export const mean = (xs: number[]) => sum(xs) / xs.length;
export const change = (a: number, b: number) => 100 * (b / a - 1);

export function requireSamples(row: Row) {
  checkCount(row.id, row, row.singleRunReason);
  if (row.recording) checkCount(row.id + " 的阶段录制", row.recording);
}

function checkCount(id: string, group: Series, reason?: string) {
  const count = group.candidate.runs.length;
  if (group.baseline && group.baseline.runs.length !== count)
    throw Error(id + " 的对照组与实验组轮数不同");
  if (count === 1 && reason?.trim()) return;
  if (count < 3)
    throw Error(id + " 公开实测至少需要三轮，难以复测的单次记录请填写 singleRunReason");
  if (reason) throw Error(id + " 已有多轮实测，请移除 singleRunReason");
}

export function sampleLabel(row: Pick<SummaryRow, "count" | "baselineCount">) {
  if (row.count === 1) return "单次实测";
  return (row.baselineCount ? "各 " : "") + row.count + " 轮均值";
}
