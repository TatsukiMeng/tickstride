import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { invoke } from "../recording";
import { areas, nearestArea, queryAreas, queryRows } from "../results/worldgen";
import type { Area } from "../results/model";
import { java } from "./host";
import { localReport } from "./offline";

type Filter = { id?: string; namespace?: string; area?: string; chunk?: string };
type Step = { phase: string; method: string; calls: number; selfNs: number; totalNs: number };
type Group = {
  id: string;
  attempts: number;
  valid: number;
  pieces?: number;
  attemptNs: number;
  failedNs: number;
  placements: number;
  placementNs: number;
};
type Entry = {
  x: number;
  z: number;
  id: string;
  phase: string;
  ns: number;
  success?: boolean;
  pieces?: number;
};

// 早期探针按方法编号记录累计耗时，只有选址尝试有结构名。
const legacyMethods = [
  "distribute",
  "attempt",
  "generate",
  "findPoint",
  "validBiome",
  "getPiecesBuilder",
  "getBaseHeight",
  "getBaseColumn",
  "tryLoad",
  "Jigsaw.expand",
  "shapes",
  "shuffleJigsaws",
  "setStart",
  "notify",
  "climate",
  "isChunk",
  "place",
  "placeInWorld",
  "processBlocks",
  "doBiomes",
  "surface",
  "buildSurface",
  "getTemplate",
  "decode",
  "matchBiome",
  "Jigsaw.init",
  "shufflePool",
  "pieceBounds",
  "readStructure",
  "loadResource",
];

const legacyPhase: Record<string, string> = {
  0: "scan",
  1: "attempt",
  13: "notify",
  16: "placement",
};

export function analyzeStructures(
  rows: string[][],
  queries: string[][],
  legacy: string[][],
  origins: Area[],
  filter: Filter,
) {
  const groups = new Map<string, Group>(),
    steps = new Map<string, Step>();
  const entries: Entry[] = [];
  const inRegion = (x: number, z: number) =>
    (!filter.area || nearestArea(x, z, origins) + 1 === Number(filter.area)) &&
    (!filter.chunk || filter.chunk === x + "," + z);
  const selected = (id: string) =>
    (!filter.id || id === filter.id) &&
    (!filter.namespace || id.startsWith(filter.namespace + ":"));
  const add = (event: Entry) => {
    if (!selected(event.id)) return;
    entries.push(event);
    const { id, phase, ns } = event;
    let group = groups.get(id);
    if (!group) {
      group = {
        id,
        attempts: 0,
        valid: 0,
        attemptNs: 0,
        failedNs: 0,
        placements: 0,
        placementNs: 0,
      };
      groups.set(id, group);
    }
    if (phase === "attempt") {
      group.attempts++;
      group.attemptNs += ns;
      if (event.success) group.valid++;
      else group.failedNs += ns;
      if (event.pieces !== undefined) group.pieces = (group.pieces ?? 0) + event.pieces;
    } else {
      group.placements++;
      group.placementNs += ns;
    }
  };
  const step = (
    id: string,
    phase: string,
    method: string,
    calls: number,
    selfNs: number,
    totalNs: number,
  ) => {
    if (!selected(id)) return;
    const key = phase + "/" + method;
    const item = steps.get(key) ?? { phase, method, calls: 0, selfNs: 0, totalNs: 0 };
    item.calls += calls;
    item.selfNs += selfNs;
    item.totalNs += totalNs;
    steps.set(key, item);
  };
  let attempts = false,
    placements = false;
  for (const [x, z, id, type, a, b, c, d, e] of rows) {
    if (type === "attempt") attempts = true;
    if (type === "placement") placements = true;
    if (!inRegion(+x, +z)) continue;
    const item = { x: +x, z: +z, id, phase: type, ns: +a };
    if (type === "attempt") add({ ...item, success: b === "true", pieces: +c });
    if (type === "placement") add(item);
    if (type === "step") step(id, a, b, +c, +d, +e);
  }
  for (const [root, x, z, key, ok, ns, ...parts] of legacy) {
    if (!legacyPhase[root]) continue;
    if (root === "1") attempts = true;
    if (!inRegion(+x, +z)) continue;
    const id = key.split(" / ").at(-1)!.split("]")[0];
    if (root === "1") add({ x: +x, z: +z, id, phase: "attempt", ns: +ns, success: ok === "1" });
    for (const part of parts) {
      const [method, calls, self, total] = part.split(":").map(Number);
      step(id, legacyPhase[root], legacyMethods[method], calls, self, total);
    }
  }
  // 查询位置可能与发起它的结构跨区块。按调用坐标独立统计。
  const scoped =
    filter.id || filter.namespace
      ? []
      : queries.filter(([, , , x, z]) => inRegion(+x >> 4, +z >> 4));
  const counts = scoped.length ? queryAreas(scoped, origins) : [];
  const terrain = counts.flatMap((q, i) =>
    q.columns + q.heights ? [{ ...origins[i], ...q }] : [],
  );
  const types = new Map<string, { kind: string; calls: number; ns: number; surfaces: number }>();
  for (const [, , kind, , , ns, surfaces] of scoped) {
    const item = types.get(kind) ?? { kind, calls: 0, ns: 0, surfaces: 0 };
    item.calls++;
    item.ns += +ns;
    item.surfaces += +surfaces;
    types.set(kind, item);
  }
  if (!entries.length && !steps.size && !terrain.length)
    throw Error("没有命中所选结构或查询，请核对录制项、注册名与区域");
  return {
    attempts,
    placements,
    terrain,
    queries: [...types.values()],
    groups: [...groups.values()].sort(
      (a, b) => b.attemptNs + b.placementNs - a.attemptNs - a.placementNs,
    ),
    steps: [...steps.values()].sort((a, b) => b.selfNs - a.selfNs),
    entries: entries.sort((a, b) => b.ns - a.ns),
  };
}

function report(name: string, data: ReturnType<typeof analyzeStructures>) {
  const ms = (ns: number) => (ns / 1e6).toFixed(3);
  const lines = ["# 结构明细 · " + name];
  if (data.terrain.length)
    lines.push(
      "",
      "| 起点区块 | 高度查询 | 整列查询 | 整列坐标 | 4×4 单元 |",
      "| --- | ---: | ---: | ---: | ---: |",
      ...data.terrain.map(
        (q) =>
          `| ${q.x}, ${q.z} | ${q.heights} | ${q.columns} | ${q.distinctColumns} | ${q.columnCells} |`,
      ),
      "",
      "| 查询类型 | 调用 | 累计 ms | 初步地表计算 |",
      "| --- | ---: | ---: | ---: |",
      ...data.queries.map(
        (q) =>
          `| ${q.kind === "col" ? "整列" : q.kind} | ${q.calls} | ${ms(q.ns)} | ${q.surfaces} |`,
      ),
    );
  if (data.groups.length)
    lines.push(
      "",
      "| 注册名 | 尝试 | 有效起点 | 部件 | 选址 ms | 其中失败 ms | 逐区块放置 | 放置 ms |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
      ...data.groups.map(
        (g) =>
          `| ${g.id} | ${data.attempts ? g.attempts : "—"} | ${data.attempts ? g.valid : "—"} | ${g.pieces ?? "—"} | ${data.attempts ? ms(g.attemptNs) : "—"} | ${data.attempts ? ms(g.failedNs) : "—"} | ${data.placements ? g.placements : "—"} | ${data.placements ? ms(g.placementNs) : "—"} |`,
      ),
    );
  if (data.steps.length)
    lines.push(
      "",
      "| 环节 | 方法 | 调用 | 自身 ms | 含子调用 ms |",
      "| --- | --- | ---: | ---: | ---: |",
      ...data.steps.map(
        (s) => `| ${s.phase} | ${s.method} | ${s.calls} | ${ms(s.selfNs)} | ${ms(s.totalNs)} |`,
      ),
    );
  if (data.entries.length)
    lines.push(
      "",
      "## 耗时最长的十次调用",
      "",
      ...data.entries
        .slice(0, 10)
        .map(
          (e) =>
            `- ${e.id} · 区块 (${e.x}, ${e.z}) · ${e.phase === "placement" ? "放置" : e.success ? "生成起点" : "选址失败"} · ${ms(e.ns)} ms`,
        ),
    );
  return lines.join("\n");
}

export async function structures(args: string[]) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      id: { type: "string" },
      namespace: { type: "string" },
      area: { type: "string" },
      chunk: { type: "string" },
    },
  });
  if (positionals.length !== 1)
    throw Error(
      "用法：structures 诊断目录 [--id 注册名 | --namespace 模组] [--area 序号 | --chunk X,Z]",
    );
  const dir = resolve(positionals[0]);
  const origins = await areas(dir, await Bun.file(join(dir, "worldgen.json")).json());
  const lines = await invoke([
    java,
    "tools/WorldgenSummary.java",
    "structures",
    join(dir, "generation.jfr"),
  ]);
  const legacy = async (name: string) => {
    const file = Bun.file(join(dir, name));
    return (await file.exists()) ? queryRows(await file.text()) : [];
  };
  const rows = queryRows(lines);
  const queries = rows.filter((r) => r[1] === "query").map((r) => r.slice(2));
  const result = analyzeStructures(
    rows.filter((r) => r[1] !== "query"),
    queries.length ? queries : await legacy("columns.tsv"),
    rows.some((r) => r[3] === "attempt") ? [] : await legacy("structure-components.tsv"),
    origins,
    values,
  );
  const dest = await localReport("structures");
  const text = report(basename(dir), result);
  await Bun.write(
    join(dest, "summary.json"),
    JSON.stringify({ dir, filter: values, ...result }, null, 2),
  );
  await Bun.write(join(dest, "report.md"), text + "\n");
  console.log(dest + "\n" + text);
}
