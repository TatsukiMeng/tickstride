import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { copyPack } from "./run";
import { differences, save } from "./save";

test("按坐标对照方块实体，战利品种子保留 64 位精度，包围盒最高 Y 单列", () => {
  const chest = {
    id: "minecraft:chest",
    loot: "minecraft:chests/simple_dungeon",
    seed: "9223372036854775806",
  };
  const first = {
    full: 1,
    starts: [],
    references: [],
    entities: { "2,0,1": chest, "1,0,1": { id: "spawner" } },
    points: [{ x: 2, y: 0, z: 1, state: "stone" }],
  };
  const second = {
    ...first,
    entities: { "1,0,1": { id: "spawner" }, "2,0,1": { ...chest, seed: "9223372036854775807" } },
  };
  const report = {
    worlds: [first, second],
    heightmaps: [],
    structures: [],
    pieceMaxY: ["test/BB"],
  };
  expect(differences(report)).toEqual({
    heightmaps: [],
    structures: [],
    entities: [],
    loot: ["2,0,1"],
    blocks: [],
  });
  second.entities["1,0,1"].id = "chest";
  second.points = [{ ...first.points[0], state: "sand" }];
  expect(differences(report).entities).toEqual(["1,0,1"]);
  expect(differences(report).blocks).toEqual(["2,0,1"]);
  expect(() => save(["x", "--at", "2,0"], new AbortController().signal)).toThrow("方块坐标");
});

test("重进复制原实例的模组和配置，原探针保留在来源目录", async () => {
  const root = await mkdtemp(join(tmpdir(), "tickstride-reopen-"));
  try {
    const dest = join(root, "copy");
    const write = (p: string) => Bun.write(join(root, p), p);
    await write("mods/test.jar");
    await write("mods/tickstride.jar");
    await write("config/example.toml");
    await copyPack(root, dest, "test.jar");
    expect(await Bun.file(join(dest, "mods/test.jar")).exists()).toBe(false);
    expect(await Bun.file(join(dest, "mods/tickstride.jar")).text()).toBe("mods/tickstride.jar");
    await Bun.write(join(dest, "config/example.toml"), "other");
    expect(await Bun.file(join(root, "config/example.toml")).text()).toBe("config/example.toml");
    expect(await Bun.file(join(root, "mods/test.jar")).exists()).toBe(true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
