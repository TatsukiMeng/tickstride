import { existsSync } from "node:fs";
import { join } from "node:path";
import { invoke } from "../recording";
import type { WorldgenResult } from "../worldgen-report";
import type { Area, Run, Stage } from "./model";

export const sites = [
  [10230, 9994],
  [10065, 9993],
  [10314, 9987],
  [14303, 16348],
];
const standard = [
  [10080, 10000],
  [10160, 10000],
  [10240, 10000],
  [10320, 10000],
];
export async function areas(
  dir: string,
  result: WorldgenResult,
  labels?: string[],
): Promise<Area[]> {
  const legacy = Bun.file(join(dir, "areas.tsv"));
  let coords = result.sites ? sites : standard;
  if (result.sites === undefined && (await legacy.exists())) {
    coords = (await legacy.text())
      .trim()
      .split("\n")
      .map((line) => line.split("\t").slice(2, 4).map(Number));
  }
  if (result.readyNs.length !== coords.length || result.batchNs.length !== coords.length)
    throw Error("计时批次与区域不一致");
  return coords.map(([x, z], i) => ({ x, z, label: labels?.[i] }));
}
export async function workers(dir: string) {
  const log = Bun.file(join(dir, "console.log"));
  if (!(await log.exists())) return;
  const count = (await log.text()).match(/worldgen workers: (\d+)/)?.[1];
  return count ? Number(count) : undefined;
}

// 一批录制共用一次 Java 源文件启动。每行是一份录制中的一个阶段。
export async function readStages(recordings: Map<string, Run>, origins: Area[]) {
  if (!recordings.size) return;
  const local = ".local/jdks/17/Contents/Home/bin/java";
  const java = process.env.JAVA_HOME
    ? join(process.env.JAVA_HOME, "bin/java")
    : existsSync(local)
      ? local
      : "java";
  const areas = origins.map(({ x, z }) => x + "," + z).join(";");
  const rows = await invoke([
    java,
    "tools/WorldgenSummary.java",
    "--tsv",
    areas,
    ...recordings.keys(),
  ]);
  const runs = Array.from(recordings.values());
  const queries = new Map<Run, string[][]>();
  for (const line of rows.split("\n")) {
    if (!line) continue;
    const [file, name, ...fields] = line.split("\t");
    const run = runs[+file];
    if (name === "query") {
      if (!queries.has(run)) queries.set(run, []);
      queries.get(run)!.push(fields);
      continue;
    }
    if (name === "structure") {
      const [area, count, coveredNs] = fields.map(Number);
      (run.structurePlacements ??= [])[area] = { count, coveredNs };
      continue;
    }
    const [count, p50, p95, max, sum, covered, peak, ...parts] = fields;
    const stage: Stage = { count: +count, p50Ns: +p50, p95Ns: +p95, maxNs: +max, sumNs: +sum };
    if (covered) {
      stage.coveredNs = +covered;
      stage.peak = +peak;
    }
    (run.stages ??= {})[name] = stage;
    if (parts.length === origins.length && parts.every(Boolean)) {
      (run.areaCoveredNs ??= {})[name] = parts.map(Number);
    }
  }
  for (const [run, rows] of queries) run.structureQueries = queryAreas(rows, origins);
}

// 选址探针用方块坐标记录 getBaseHeight 与 getBaseColumn，按调用位置归入附近的测区。
export async function structureQueries(dir: string, origins: Area[]) {
  const file = Bun.file(join(dir, "columns.tsv"));
  if (!(await file.exists())) return;
  return queryAreas(queryRows(await file.text()), origins);
}

export const queryRows = (text: string) =>
  text
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));

export function nearestArea(x: number, z: number, origins: Area[]) {
  const distance = (a: Area) => (x - a.x) ** 2 + (z - a.z) ** 2;
  return origins.reduce((best, a, j) => (distance(a) < distance(origins[best]) ? j : best), 0);
}

export function queryAreas(rows: string[][], origins: Area[]) {
  const groups = origins.map(() => ({
    heights: 0,
    columns: 0,
    positions: new Set<string>(),
    cells: new Set<string>(),
  }));
  for (const [, , type, x, z] of rows) {
    const group = groups[nearestArea(+x >> 4, +z >> 4, origins)];
    if (type === "col") {
      group.columns++;
      group.positions.add(x + "," + z);
      group.cells.add((+x >> 2) + "," + (+z >> 2));
    } else group.heights++;
  }
  return groups.map(({ heights, columns, positions, cells }) => ({
    heights,
    columns,
    distinctColumns: positions.size,
    columnCells: cells.size,
  }));
}
