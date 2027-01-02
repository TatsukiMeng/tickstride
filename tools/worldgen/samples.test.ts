import { expect, test } from "bun:test";
import { correlate } from "./samples";
import { analyzeStructures } from "./structures";
import { queryAreas } from "../results/worldgen";

test("同线程半开区间按内层事件归属，筛选父事件能包含子调用", () => {
  const rows = [
    "m 0 Noise.sample",
    "m 1 Chunk.start",
    "s 1 10 0 1",
    "s 1 12 0 0 1",
    "s 1 18 1",
    "s 1 20 0",
    "s 2 12 1",
    "w 1 12 18 attempt demo:village",
    "w 1 10 20 stage starts",
    "gc 120",
  ]
    .join("\n")
    .replaceAll(" ", "\t");
  const all = correlate(rows, {});
  expect(all).toMatchObject({ total: 5, matched: 3, unmatched: 2, selected: 5, pausesNs: 120 });
  expect(Object.fromEntries(all.events)).toEqual({
    "stage starts": 2,
    "attempt demo:village": 1,
    未归属: 2,
  });
  expect(Object.fromEntries(all.inclusive)["Noise.sample"]).toBe(3);
  expect(correlate(rows, { id: "demo:village", frame: "Chunk." }).leaf).toEqual([
    ["Noise.sample", 1],
  ]);
  expect(correlate(rows, { kind: "stage" }).selected).toBe(3);
  expect(() => correlate("gc\t0", {})).toThrow("ExecutionSample");
});

test("按注册名或区域区分有效起点、失败选址、部件及逐区块放置", () => {
  const rows = [
    ["0", "0", "a:town", "attempt", "200", "true", "5"],
    ["0", "0", "a:town", "step", "attempt", "pieces", "5", "12", "140"],
    ["1", "1", "a:town", "attempt", "100", "false", "0"],
    ["1", "1", "a:town", "step", "attempt", "pieces", "1", "5", "50"],
    ["1", "1", "a:town", "placement", "16"],
    ["51", "51", "b:town", "placement", "90"],
  ];
  const origins = [
    { x: 0, z: 0 },
    { x: 50, z: 50 },
  ];
  const data = analyzeStructures(rows, [], [], origins, { namespace: "a" });
  expect(data.groups).toEqual([
    {
      id: "a:town",
      attempts: 2,
      valid: 1,
      pieces: 5,
      attemptNs: 300,
      failedNs: 100,
      placements: 1,
      placementNs: 16,
    },
  ]);
  expect(data.steps[0]).toMatchObject({ calls: 6, selfNs: 17, totalNs: 190 });
  expect(analyzeStructures(rows, [], [], origins, { area: "2" }).entries).toHaveLength(1);
  expect(analyzeStructures(rows, [], [], origins, { chunk: "0,0" }).groups[0].placements).toBe(0);
  expect(() => analyzeStructures(rows, [], [], origins, { id: "other" })).toThrow("没有命中");
  const old = analyzeStructures(
    [],
    [],
    [
      [
        "1",
        "2",
        "3",
        "Optional[ResourceKey[minecraft:worldgen/structure / a:town]]",
        "1",
        "200",
        "7:4:100:120",
      ],
    ],
    origins,
    { id: "a:town" },
  );
  expect(old.steps[0].method).toBe("getBaseColumn");
  expect(old.groups[0].pieces).toBeUndefined();
  expect(old.placements).toBeFalse();
});

test("整列查询按负坐标向下取整，同单元的不同列分别计数", () => {
  const rows = [-1, -1, -4, -5, 0].map((x) => ["0", "1", "col", String(x), "0", "1", "0"]);
  expect(queryAreas(rows, [{ x: 0, z: 0 }])).toEqual([
    { heights: 0, columns: 5, distinctColumns: 4, columnCells: 3 },
  ]);
});
