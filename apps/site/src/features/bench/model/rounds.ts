import { compare, sampleValue } from "@results/metrics";
import type { Detail, Reading, Series, Run, Stage } from "@results/model";

function pairedReadings(
  { baseline, candidate }: Series,
  m: Reading,
  read: (run: Run) => number | undefined,
) {
  return candidate.runs.map((run) => {
    const other = baseline?.runs.find((r) => r.pair === run.pair);
    return compare(
      { ...m, id: String(run.pair), label: "第 " + run.pair + " 轮" },
      other && read(other),
      read(run)!,
    );
  });
}
export function roundReadings({ row }: Detail, m: Reading) {
  return pairedReadings(row, m, (run) => sampleValue(run, m));
}
export function areaRounds({ row }: Detail, metric: Reading, index: number) {
  const field = metric.id === "full" ? "batchNs" : "readyNs";
  return pairedReadings(row, metric, (run) => run[field]![index] / 1e9);
}
export function stageRounds({ row }: Detail, stage: string, metric: Reading) {
  const divisor = metric.unit === "毫秒" ? 1e6 : 1;
  return pairedReadings(row.recording!, metric, (run) => {
    const raw = run.stages?.[stage]?.[metric.id as keyof Stage];
    return raw === undefined ? undefined : raw / divisor;
  });
}
export function range(values: number[], unit: string) {
  return [Math.min(...values), Math.max(...values)].map((n) => n.toFixed(3)).join("–") + " " + unit;
}
