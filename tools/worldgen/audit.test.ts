import { expect, test } from "bun:test";
import { checkLogs, snapshotFields } from "./audit";

test("按实际注入与关闭配置核对，不把未应用的 C2ME 适配写成已通过", () => {
  const log = "Tickstride 世界生成采样完成\nAll dimensions are saved";
  const mix = (name: string) => "Mixing " + name + " from tickstride.mixins.json";
  const debug = [mix("columns.GeneratorMixin"), mix("biomes.SamplerMixin")].join("\n");
  const side = { artifact: "local", settings: ["-Dtickstride.worldgen.blocks=false"], runs: [] };
  expect(checkLogs("b", log, debug, side, false)).toEqual(["biomes", "columns"]);
  expect(() => checkLogs("b", log, debug, side, true)).toThrow("C2ME");
  expect(() => checkLogs("b", log, debug + "\n" + mix("blocks.RegionMixin"), side, false)).toThrow(
    "blocks",
  );
  expect(() => checkLogs("b", "Tickstride 世界生成采样完成", debug, side, false)).toThrow("保存");
  expect(() => checkLogs("b", log + "\nFailed to save chunk", debug, side, false)).toThrow(
    "服务端异常",
  );
});

test("只核对实际请求的阶段，排除缺测和确定性差异，保留装饰波动", () => {
  const full = { checked: 144, changed: 0 };
  const result = {
    chunks: 144,
    differences: 20000,
    remaining: 20000,
    variable: 0,
    fields: {
      biomes: full,
      structures: full,
      blocks: { checked: 144, changed: 115 },
      surface: { checked: 143, changed: 0 },
    },
  };
  const input = { dir: "evidence", result };
  expect(snapshotFields([], input, 144)).toEqual(["biomes", "structures"]);
  expect(() => snapshotFields(["-Dtickstride.verifySurface=true"], input, 144)).toThrow("143/144");
  expect(() => snapshotFields(["-Dtickstride.verifyNoise=true"], input, 144)).toThrow("noise");
  result.fields.structures = { checked: 144, changed: 1 };
  expect(() => snapshotFields([], input, 144)).toThrow("structures 有 1 个区块不同");
});
