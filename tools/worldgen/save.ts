import { basename, join, resolve } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { areas } from "../results/worldgen";
import type { WorldgenResult } from "../worldgen-report";
import { localReport, offline } from "./offline";

type Block = { x: number; y: number; z: number; state: string; entity?: string };
type Inventory = {
  full: number;
  starts: { id: string; x: number; z: number; pieces: number; nbt?: string }[];
  references: { id: string; x: number; z: number; startX: number; startZ: number }[];
  entities: Record<string, { id: string; loot?: string; seed?: string }>;
  points: Block[];
};
type Saved = {
  worlds: Inventory[];
  heightmaps: string[];
  structures: string[];
  pieceMaxY: string[];
};

const position = ({ x, y, z }: Block) => [x, y, z].join(",");
export function differences(saved: Saved) {
  const [a, b] = saved.worlds;
  const changes = {
    heightmaps: saved.heightmaps,
    structures: saved.structures,
    blocks: a.points.filter((p, i) => p.state !== b.points[i].state).map(position),
    entities: [] as string[],
    loot: [] as string[],
  };
  for (const key of new Set([...Object.keys(a.entities), ...Object.keys(b.entities)])) {
    const x = a.entities[key],
      y = b.entities[key];
    if (x?.id !== y?.id) changes.entities.push(key);
    if (x?.loot !== y?.loot || x?.seed !== y?.seed) changes.loot.push(key);
  }
  return changes;
}

function describe(world: Inventory, name: string, filter?: string) {
  const entities = Object.values(world.entities);
  const starts = world.starts.filter((s) => !filter || s.id === filter);
  const lines = [
    "## " + name,
    "",
    `${world.full} 个 FULL 区块，${world.starts.length} 个有效起点，${entities.length} 个方块实体，其中 ${entities.filter((e) => e.loot).length} 个带战利品表。抽查 ${world.points.length} 处方块。`,
    "",
    "| 结构 | 起点区块 | 部件数 | 区内引用数 |",
    "| --- | --- | ---: | ---: |",
    ...starts.map((s) => {
      const count = world.references.filter(
        (r) => r.id === s.id && r.startX === s.x && r.startZ === s.z,
      ).length;
      return `| ${s.id} | ${s.x}, ${s.z} | ${s.pieces} | ${count} |`;
    }),
    "",
    ...world.points.map((p) => "- " + position(p) + " " + p.state),
  ];
  if (filter)
    lines.push(
      "",
      "引用该结构的区块 " +
        world.references
          .filter((r) => r.id === filter)
          .map((r) => r.x + "," + r.z)
          .join("、"),
    );
  return lines.join("\n");
}

export async function inspect(
  directories: string[],
  signal: AbortSignal,
  points: number[][] = [],
  structure?: string,
) {
  const [source, other] = directories;
  const data: WorldgenResult = await Bun.file(join(source, "worldgen.json")).json();
  const origins = await areas(source, data);
  if (other) {
    const file = Bun.file(join(other, "worldgen.json"));
    if (await file.exists()) {
      const second: WorldgenResult = await file.json();
      if (
        String(data.seed) !== String(second.seed) ||
        !!data.amplified !== !!second.amplified ||
        !isDeepStrictEqual(origins, await areas(other, second))
      )
        throw Error("存档的种子、世界类型或测区不同");
    }
  }
  const dir = await localReport("save");
  await Bun.write(
    join(dir, "inputs.json"),
    JSON.stringify({ directories, areas: origins, side: 6, points, structure }, null, 2),
  );
  await offline("inspectWorldgen", dir, signal);
  const saved: Saved = await Bun.file(join(dir, "summary.json")).json();
  const lines = [
    "# 存档检查",
    ...saved.worlds.map((w, i) => describe(w, basename(directories[i]), structure)),
  ];
  const changes = other ? differences(saved) : undefined;
  if (changes) {
    const { heightmaps, structures, blocks, entities, loot } = changes;
    lines.push(
      "## 重进或对照后的变化",
      `高度图 ${heightmaps.length} 个区块，结构 ${structures.length} 处，抽查方块 ${blocks.length} 处，方块实体类型或位置 ${entities.length} 处，战利品表或种子 ${loot.length} 处。另有 ${saved.pieceMaxY.length} 个拼图部件仅包围盒最高 Y 改变。`,
    );
    await Bun.write(
      join(dir, "changes.json"),
      JSON.stringify({ ...changes, pieceMaxY: saved.pieceMaxY }, null, 2),
    );
  }
  const report = lines.join("\n\n");
  await Bun.write(join(dir, "report.md"), report + "\n");
  console.log(dir + "\n" + report);
  return { dir, changes, points: saved.worlds[0].points };
}

export function save(args: string[], signal: AbortSignal) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      at: { type: "string", multiple: true },
      structure: { type: "string" },
    },
  });
  if (!positionals.length || positionals.length > 2)
    throw Error("用法：save 原始报告 [对照目录] [--at X,Y,Z] [--structure 注册名]");
  const points = (values.at ?? []).map((p) => {
    if (!/^-?\d+,-?\d+,-?\d+$/.test(p)) throw Error("--at 需要方块坐标 X,Y,Z");
    return p.split(",").map(Number);
  });
  return inspect(
    positionals.map((p) => resolve(p)),
    signal,
    points,
    values.structure,
  );
}
