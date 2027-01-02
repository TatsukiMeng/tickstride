import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { WorldgenResult } from "../worldgen-report";

export function scenario(args: string[], paired = false) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      "verify-noise": { type: "boolean" },
      "verify-carvers": { type: "boolean" },
      "verify-surface": { type: "boolean" },
      lazy: { type: "boolean" },
      edges: { type: "boolean" },
      veins: { type: "boolean" },
      cells: { type: "boolean" },
      placement: { type: "boolean" },
      gradient: { type: "boolean" },
      bands: { type: "boolean" },
      sky: { type: "boolean" },
      reach: { type: "boolean" },
      decoration: { type: "string" },
      columns: { type: "boolean" },
      heights: { type: "boolean" },
      flora: { type: "boolean" },
      tags: { type: "boolean" },
      audit: { type: "boolean" },
      timing: { type: "boolean" },
      pack: { type: "string" },
      detail: { type: "boolean" },
      "trace-queries": { type: "boolean" },
      structures: { type: "boolean" },
      samples: { type: "boolean" },
      sites: { type: "boolean", default: false },
      disable: { type: "string" },
      amplified: { type: "boolean", default: false },
      aquifer: { type: "string", default: "vanilla" },
      mode: { type: "string", default: "forge" },
      config: { type: "string" },
      reference: { type: "string" },
      seed: { type: "string", default: "20261231" },
    },
  });
  if (values.structures) {
    values.detail = true;
    values["trace-queries"] = true;
  }
  if (values.flora) values.placement = true;
  if (values.bands) values.cells = true;
  if (values.columns) {
    values.cells = true;
    values.edges = true;
  }
  if (values.sky) {
    values.edges = true;
    values.cells = true;
    if (values.aquifer === "vanilla") values.aquifer = values.audit ? "check" : "air";
  }
  if (values.decoration && !["serial", "local"].includes(values.decoration))
    throw Error("装饰调度可选 serial、local");
  const modes = [
    "forge",
    "surface",
    "surface2",
    "surface4",
    "split",
    "pipeline",
    "layers",
    "direct",
    "both",
  ];
  if (!["vanilla", "air", "check"].includes(values.aquifer))
    throw Error("含水层模式可选 vanilla、air、check");
  if (!modes.includes(values.mode)) throw Error("调度模式可选 " + modes.join("、"));
  if (
    !/^-?\d+$/.test(values.seed) ||
    BigInt.asIntN(64, BigInt(values.seed)) !== BigInt(values.seed)
  )
    throw Error("实验种子使用 64 位整数");
  values.seed = String(BigInt(values.seed));
  if (values.pack !== undefined) {
    if (!/^[a-zA-Z0-9_-]+$/.test(values.pack) || values.pack.toLowerCase() === "smoke")
      throw Error("请指定独立整合包目录名");
    if (values.decoration === "local") throw Error("整合包存在跨区读写，请保留原装饰调度");
  }
  const timing = paired || !!values.timing;
  const verify = values["verify-noise"]
    ? ("noise" as const)
    : values["verify-carvers"]
      ? ("carvers" as const)
      : values["verify-surface"]
        ? ("surface" as const)
        : undefined;
  if (
    timing &&
    (verify ||
      values.reference !== undefined ||
      values.detail ||
      values["trace-queries"] ||
      values.samples ||
      values.audit ||
      values.reach ||
      values.aquifer === "check")
  )
    throw Error("纯计时与快照、参考目录、细分采样和逐点核对冲突，请单独运行诊断轮");
  const flags: string[] = [];
  if (values["trace-queries"]) flags.push("-Dtickstride.traceQueries=true");
  if (values.sites) flags.push("-Dtickstride.sites=true");
  if (values.disable !== undefined) {
    const disabled = new Set(values.disable.split(","));
    for (const key of ["columns", "biomes", "blocks"]) {
      if (disabled.delete(key)) flags.push("-Dtickstride.worldgen." + key + "=false");
    }
    if (disabled.size) throw Error("--disable 可选 columns、biomes、blocks，多项用逗号分隔");
  }
  const verifyCarvers = verify === "noise" || verify === "carvers";
  const verifySurface = values["verify-surface"] || verifyCarvers;
  if (values["verify-noise"]) flags.push("-Dtickstride.verifyNoise=true");
  if (verifyCarvers) flags.push("-Dtickstride.verifyCarvers=true");
  if (verifySurface) flags.push("-Dtickstride.verifySurface=true");
  for (const option of [
    "detail",
    "samples",
    "structures",
    "flora",
    "heights",
    "columns",
    "reach",
    "sky",
    "bands",
    "gradient",
    "placement",
    "cells",
    "veins",
    "edges",
    "lazy",
    "tags",
    "audit",
  ] as const) {
    if (values[option]) flags.push("-Dtickstride." + option + "=true");
  }
  if (values.aquifer !== "vanilla") flags.push("-Dtickstride.aquifer=" + values.aquifer);
  if (values.decoration) flags.push("-Dtickstride.decoration=" + values.decoration);
  if (values.mode !== "forge") flags.push("-Dtickstride.scheduler=" + values.mode);
  if (timing) flags.push("-Dtickstride.timing=true");
  const mods = positionals.map((path) => resolve(path));
  if (new Set(mods.map((path) => basename(path))).size !== mods.length)
    throw Error("附加模组 JAR 重名");
  return {
    timing,
    seed: values.seed,
    amplified: values.amplified,
    sites: values.sites,
    mode: values.mode,
    aquifer: values.aquifer,
    flags,
    mods,
    pack: values.pack,
    config: values.config && resolve(values.config),
    reference: values.reference && resolve(values.reference),
    verify,
  };
}
export type Scenario = ReturnType<typeof scenario>;
export async function checkReference(input: Scenario) {
  const root = input.reference;
  if (!root) return;
  const baseline: WorldgenResult = await Bun.file(join(root, "worldgen.json")).json();
  if ((baseline.amplified ?? false) !== input.amplified)
    throw Error("对照组世界类型不同，请核对 --amplified");
  if (String(baseline.seed) !== input.seed)
    throw Error("对照组种子不同，请指定 --seed " + baseline.seed);
  if (!!baseline.sites !== input.sites) throw Error("对照组区域不同，请核对 --sites");
  const first = input.sites ? "10230-9994.nbt" : "10080-10000.nbt";
  if (baseline.timing || !(await Bun.file(join(root, first)).exists()))
    throw Error("基准缺少区块快照，请去掉 --timing 生成对照");
  const meta = Bun.file(join(root, "environment.json"));
  if (input.verify && (await meta.exists())) {
    const { args } = (await meta.json()) as { args: string[] };
    const key = { noise: "Noise", carvers: "Carvers", surface: "Surface" }[input.verify];
    if (!args.includes("-Dtickstride.verify" + key + "=true"))
      throw Error("基准缺少 --verify-" + input.verify + " 结果");
  }
}
