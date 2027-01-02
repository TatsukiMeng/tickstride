import { hostProperties, limits } from "../results/environment";
import { copyFile, cp, mkdir, mkdtemp, symlink } from "node:fs/promises";
import { constants, existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { Console } from "../console";
import { forgeArgs, forgeArguments } from "../forge";
import { invoke, machine } from "../recording";
import { observed, worldgenReport, type WorldgenResult } from "../worldgen-report";
import { java, reports, requirePower, target } from "./host";
import type { Scenario } from "./options";

export const fatalGeneration =
  /Error executing task on Chunk source main thread executor|Encountered an unexpected exception|Failed to start the minecraft server|This crash report has been saved to:/;

export async function installation(pack?: string) {
  const base = pack ? resolve(".local/servers", pack) : resolve(process.env.SMOKE_DIR!);
  const launch = pack ? await forgeArguments(base) : "@" + forgeArgs(process.env.FORGE_VERSION!);
  if (!existsSync(join(base, launch.slice(1))) || !existsSync(join(base, "eula.txt")))
    throw Error(pack ? "整合包副本缺少 Forge 或 EULA" : "请先用 ./dev smoke 准备 Forge 实例");
  return { base, launch };
}
type Installation = Awaited<ReturnType<typeof installation>>;

// APFS / 支持写时复制的文件系统可共享只读数据页，每个实例保留独立可写文件。
export const cloneOptions = { recursive: true, mode: constants.COPYFILE_FICLONE };
export async function copyPack(from: string, to: string, omit?: string) {
  for (const part of [
    "mods",
    "config",
    "defaultconfigs",
    "kubejs",
    "tacz",
    "tlm_custom_pack",
    "local",
  ]) {
    const path = join(from, part);
    if (existsSync(path))
      await cp(
        path,
        join(to, part),
        part === "mods" && omit
          ? {
              ...cloneOptions,
              filter: (file) => file !== join(path, omit),
            }
          : cloneOptions,
      );
  }
}

export async function setup(
  dir: string,
  server: Installation,
  input: Scenario,
  probe?: string,
  snapshot?: string,
) {
  for (const name of ["libraries", "eula.txt"])
    await symlink(join(server.base, name), join(dir, name));
  if (input.pack) await copyPack(server.base, dir);
  await mkdir(join(dir, "mods"), { recursive: true });
  if (input.config) {
    await mkdir(join(dir, "config"), { recursive: true });
    await copyFile(input.config, join(dir, "config", basename(input.config)));
  }
  for (const jar of probe ? [probe, ...input.mods] : input.mods)
    await copyFile(jar, join(dir, "mods", basename(jar)), constants.COPYFILE_EXCL);
  if (snapshot) await cp(snapshot, join(dir, "world"), cloneOptions);
  await Bun.write(
    join(dir, "server.properties"),
    (input.pack ? "allow-flight=true\ndifficulty=hard\n" : "") +
      "server-ip=127.0.0.1\nserver-port=0\nview-distance=4\nsimulation-distance=4\nlevel-seed=" +
      input.seed +
      (input.amplified ? "\nlevel-type=minecraft:amplified\n" : "\n"),
  );
}

export async function provenance() {
  return {
    ...machine(),
    hardware: hostProperties(),
    target,
    java: await invoke([java, "--version"]),
    commit: await invoke(["git", "rev-parse", "HEAD"]),
    dirty: !!(await invoke(["git", "status", "--porcelain"])),
  };
}
export type Environment = Awaited<ReturnType<typeof provenance>>;
export type Runtime = {
  installation: Installation;
  probe: string;
  environment: Environment;
  snapshot?: string;
  allowBattery?: boolean;
};

export async function runServer(
  dir: string,
  command: string[],
  signal: AbortSignal,
  work: number | ((server: Console) => Promise<void>),
) {
  const server = new Console(dir, fatalGeneration);
  const started = performance.now();
  let ready = started;
  try {
    signal.throwIfAborted();
    await server.start(command, dir, signal);
    ready = performance.now();
    if (typeof work === "function") await work(server);
    else if (work) await server.waitFor(/Tickstride 世界生成采样完成/, 0, work, signal);
  } catch (error) {
    await server.stopOwned(5000).catch((stop: Error) => console.error(stop.message));
    throw error;
  }
  const completed = performance.now();
  const stopOffset = Bun.file(server.log).size;
  const exit = await server.stopOwned(90000);
  signal.throwIfAborted();
  if (exit !== 0) throw Error(`实验进程异常退出（${exit}），请检查 ${server.log}`);
  const shutdown = await Bun.file(server.log).slice(stopOffset).text();
  if (!shutdown.includes("All dimensions are saved"))
    throw Error("未确认保存完成，请检查 " + server.log);
  return { startupMs: ready - started, stopMs: performance.now() - completed };
}

export function jvm(input: Scenario) {
  return [java, "-Xms1G", input.pack ? "-Xmx9G" : "-Xmx4G"];
}

async function recordCost(
  dir: string,
  start: number,
  phases: Awaited<ReturnType<typeof runServer>>,
) {
  const cost = { ...phases, totalMs: performance.now() - start };
  await Bun.write(join(dir, "cost.json"), JSON.stringify(cost));
  return cost.totalMs / 1000;
}

export async function prepareSpawn(
  root: string,
  server: Installation,
  input: Scenario,
  signal: AbortSignal,
  allowBattery = false,
) {
  const start = performance.now();
  const dir = await mkdtemp(join(root, "spawn-"));
  await setup(dir, server, input);
  await requirePower(allowBattery);
  console.log("准备出生区 " + dir);
  const phases = await runServer(dir, [...jvm(input), server.launch, "--nogui"], signal, 0);
  const seconds = await recordCost(dir, start, phases);
  console.log("出生区已保存，用时 " + seconds.toFixed(1) + " 秒");
  return join(dir, "world");
}

export function validateRun(input: Scenario, run: WorldgenResult) {
  if (
    run.readyNs.length !== 4 ||
    run.batchNs.length !== 4 ||
    run.readyNs.some((n, i) => !(n > 0 && n <= run.batchNs[i]))
  )
    throw Error("本轮缺少完整的四批就绪和 FULL 时间");
  if (input.flags.some((f) => f.startsWith("-Dtickstride.worldgen.")) && !run.mods.tickstride)
    throw Error("--disable 需要加载 Tickstride 正式 JAR");
  if (
    !!input.sites !== !!run.sites ||
    input.seed !== String(run.seed) ||
    input.amplified !== !!run.amplified ||
    input.timing !== run.timing ||
    run.mode !== input.mode ||
    run.aquifer !== input.aquifer
  )
    throw Error("服务端世界或采样模式与实验参数不符");
}

export function checkHits(run: WorldgenResult, dir: string) {
  if (!run.evidence) return;
  const missed = observed(run.evidence, "miss").filter(
    (name) => run.timing || ["surface", "layers", "air"].includes(name),
  );
  if (missed.length)
    throw Error("四批测量未命中 " + missed.join("、") + "，请检查 " + join(dir, "report.md"));
}

export async function runWorldgen(
  input: Scenario,
  runtime: Runtime,
  signal: AbortSignal,
  parent = reports,
) {
  signal.throwIfAborted();
  await requirePower(runtime.allowBattery);
  const start = performance.now();
  const dir = await mkdtemp(join(parent, "worldgen-"));
  console.log(dir);
  await setup(dir, runtime.installation, input, runtime.probe, runtime.snapshot);
  const args = [...jvm(input), "-Dtickstride.worldgen=true", ...input.flags];
  if (input.reference) args.push("-Dtickstride.reference=" + input.reference);
  await Bun.write(
    join(dir, "environment.json"),
    JSON.stringify({
      ...runtime.environment,
      resources: limits(),
      args,
      mods: input.mods,
      scenario: input,
      snapshot: runtime.snapshot,
    }),
  );
  const phases = await runServer(
    dir,
    [...args, runtime.installation.launch, "--nogui"],
    signal,
    input.pack ? 600000 : 180000,
  );
  const run: WorldgenResult = await Bun.file(join(dir, "worldgen.json")).json();
  validateRun(input, run);
  const metrics = input.timing
    ? ""
    : await invoke([java, "tools/WorldgenSummary.java", join(dir, "generation.jfr")]);
  const report = worldgenReport(run, metrics, !!input.reference, input.verify);
  await Bun.write(join(dir, "report.md"), report + "\n");
  const seconds = await recordCost(dir, start, phases);
  checkHits(run, dir);
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0) / 1e9;
  return {
    dir,
    ready: sum(run.readyNs),
    full: sum(run.batchNs),
    seconds,
    ...(run.evidence && { evidence: run.evidence }),
  };
}
