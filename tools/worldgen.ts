import { copyFile, mkdir, mkdtemp, symlink } from "node:fs/promises";
import { join, resolve, basename } from "node:path";
import { parseArgs } from "node:util";
import { Console } from "./console";
import { forgeArgs } from "./forge";
import { machine, invoke } from "./recording";
import { worldgenReport, type WorldgenResult } from "./worldgen-report";

const { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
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
    detail: { type: "boolean" },
    amplified: { type: "boolean", default: false },
    aquifer: { type: "string", default: "vanilla" },
    mode: { type: "string", default: "forge" },
    config: { type: "string" },
    reference: { type: "string" },
    seed: { type: "string", default: "20261231" },
  },
});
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
if (!/^-?\d+$/.test(values.seed)) throw Error("实验种子使用整数");
const env = process.env;
const installation = resolve(env.SMOKE_DIR!);
if (
  !(await Bun.file(join(installation, forgeArgs(env.FORGE_VERSION!))).exists()) ||
  !(await Bun.file(join(installation, "eula.txt")).exists())
)
  throw Error("请先用 ./dev smoke 准备 Forge 实例");
if (values.reference) {
  const baseline: WorldgenResult = await Bun.file(join(values.reference, "worldgen.json")).json();
  if ((baseline.amplified ?? false) !== values.amplified)
    throw Error("对照组世界类型不同，请核对 --amplified");
  if (String(baseline.seed) !== values.seed)
    throw Error("对照组种子不同，请指定 --seed " + baseline.seed);
}
const java = env.JAVA_HOME ? join(env.JAVA_HOME, "bin/java") : "java";
await mkdir(".local/reports", { recursive: true });
const dir = await mkdtemp(resolve(".local/reports/worldgen-"));
console.log(dir);
await mkdir(join(dir, "mods"));
for (const name of ["libraries", "eula.txt"])
  await symlink(join(installation, name), join(dir, name));
if (values.config) {
  await mkdir(join(dir, "config"));
  await copyFile(values.config, join(dir, "config", basename(values.config)));
}
const probe = join(env.TICKSTRIDE_TARGET!, env.TEST_JAR!);
for (const jar of [probe, ...positionals]) await copyFile(jar, join(dir, "mods", basename(jar)));
await Bun.write(
  join(dir, "server.properties"),
  "server-ip=127.0.0.1\nserver-port=0\nview-distance=4\nsimulation-distance=4\nlevel-seed=" +
    values.seed +
    (values.amplified ? "\nlevel-type=minecraft:amplified\n" : "\n"),
);
const args = [java, "-Xms1G", "-Xmx4G", "-Dtickstride.worldgen=true"];
const verifyCarvers = values["verify-carvers"] || values["verify-noise"] || false;
const verifySurface = values["verify-surface"] || verifyCarvers;
if (values["verify-noise"]) args.push("-Dtickstride.verifyNoise=true");
if (verifyCarvers) args.push("-Dtickstride.verifyCarvers=true");
if (verifySurface) args.push("-Dtickstride.verifySurface=true");
for (const option of [
  "detail",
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
  if (values[option]) args.push("-Dtickstride." + option + "=true");
}
if (values.aquifer !== "vanilla") args.push("-Dtickstride.aquifer=" + values.aquifer);
if (values.decoration) args.push("-Dtickstride.decoration=" + values.decoration);
if (values.mode !== "forge") args.push("-Dtickstride.scheduler=" + values.mode);
if (values.reference) args.push("-Dtickstride.reference=" + resolve(values.reference));
await Bun.write(
  join(dir, "environment.json"),
  JSON.stringify({
    ...machine(),
    args,
    mods: positionals,
    java: await invoke([java, "--version"]),
    commit: await invoke(["git", "rev-parse", "HEAD"]),
  }),
);
const server = new Console(dir);
const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());
try {
  await server.start(
    [...args, "@" + forgeArgs(env.FORGE_VERSION!), "--nogui"],
    dir,
    controller.signal,
  );
  await server.waitFor(/Tickstride 世界生成采样完成/, 0, 180000, controller.signal);
} finally {
  await server.stop();
}
if (!(await Bun.file(server.log).text()).includes("All dimensions are saved"))
  throw Error("未确认保存完成");
const run: WorldgenResult = await Bun.file(join(dir, "worldgen.json")).json();
const metrics = await invoke([java, "tools/WorldgenSummary.java", join(dir, "generation.jfr")]);
const report = worldgenReport(
  run,
  metrics,
  values.reference !== undefined,
  values["verify-noise"]
    ? "noise"
    : verifyCarvers
      ? "carvers"
      : verifySurface
        ? "surface"
        : undefined,
);
await Bun.write(join(dir, "report.md"), report + "\n");
console.log(report);
