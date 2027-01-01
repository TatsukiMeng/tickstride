import { mkdtemp } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { Console } from "../console";
import { redefine } from "../redefine";
import { buildProbe, exclusive, interruption, java, reports, requirePower, target } from "./host";
import { scenario } from "./options";
import { fatalGeneration, installation, provenance, setup } from "./run";

const port = 5006;
const kernel = "io.github.tatsukimeng.tickstride.bench.CellInterpolation";
const prefix = join(reports, "cells-" + target.split("/").slice(-2).join("-"));
const state = prefix + ".txt";
const latest = prefix + "-input.txt";
const usage =
  "用法：./dev benchmark cells {start|status|capture|compare|reload|stop|replay [文件]|micro [文件]|list}";

async function current(path: string) {
  const file = Bun.file(path);
  return (await file.exists()) ? (await file.text()).trim() : undefined;
}

async function core(task: string, signal: AbortSignal, ...args: string[]) {
  const run = Bun.spawn(
    [join(target, process.env.WRAPPER!), "-p", "core", "--max-workers=1", task, ...args],
    { stdout: "inherit", stderr: "inherit", signal },
  );
  if (await run.exited) throw Error(task + " 执行失败");
}

async function start(signal: AbortSignal) {
  const previous = await current(state);
  if (previous && new Console(previous).active()) throw Error("组件服已运行 " + previous);
  const forge = await installation();
  const probe = await buildProbe(signal);
  const dir = await mkdtemp(join(reports, "cells-"));
  const server = new Console(dir, fatalGeneration);
  await setup(dir, forge, scenario([]), probe);
  await Bun.write(join(dir, "environment.json"), JSON.stringify(await provenance()));
  await requirePower();
  const jdwp = "-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=127.0.0.1:" + port;
  try {
    await server.start(
      [java, "-Xms1G", "-Xmx4G", jdwp, "-Dtickstride.cellSession=true", forge.launch, "--nogui"],
      dir,
      signal,
    );
    signal.throwIfAborted();
    await Bun.write(state, dir);
    console.log("组件服已启动 " + dir);
  } catch (error) {
    await server.stopOwned(5000).catch((e: Error) => console.error(e.message));
    throw error;
  }
}

async function offline(command: string, path: string | undefined, signal: AbortSignal) {
  if (command === "list") return core("microCells", signal);
  const input = path ? resolve(path) : await current(latest);
  if (!input || !(await Bun.file(input).exists()))
    throw Error("未找到插值输入，请指定 cells.bin 或先在组件服执行 capture");
  if (command === "replay") return core("replayCells", signal, "-PcellInput=" + input);
  await requirePower();
  const output = await mkdtemp(join(reports, "micro-cells-"));
  console.log(output);
  await Bun.write(
    join(output, "environment.json"),
    JSON.stringify({ ...(await provenance()), input }),
  );
  return core(
    "microCells",
    signal,
    "-PcellInput=" + input,
    "-PcellOutput=" + join(output, "jmh.json"),
  );
}

async function main([command, path, ...rest]: string[]) {
  const signal = interruption();
  if (command === "--help" || !command) {
    console.log(usage);
    return;
  }
  if (rest.length || (path && !["replay", "micro"].includes(command))) throw Error(usage);
  if (["replay", "list"].includes(command)) return offline(command, path, signal);
  if (command === "micro") return exclusive(() => offline(command, path, signal));
  if (command === "start") return exclusive(() => start(signal));
  if (!["status", "stop", "capture", "compare", "reload"].includes(command)) throw Error(usage);
  const dir = await current(state);
  const server = dir && new Console(dir);
  if (command === "status") {
    console.log(server && server.active() ? "组件服运行中 " + dir : "组件服已停止");
    const input = await current(latest);
    if (input && (await Bun.file(input).exists())) console.log("最近采集 " + input);
    return;
  }
  if (command === "stop") {
    if (server) await server.stop();
    return;
  }
  if (!dir || !server || !server.active()) throw Error("请先运行 ./dev benchmark cells start");
  await exclusive(async () => {
    await requirePower();
    if (command === "reload") {
      await core("compileBenchJava", signal);
      const file = join("core/build/classes/java/bench", kernel.replaceAll(".", "/") + ".class");
      await redefine(kernel, file, port);
      console.log("已重载 " + basename(file) + "，请执行 compare 核对结果");
      return;
    }
    const output = await server.exec(
      "tickstride_cells " + command,
      /Tickstride 插值(?:完成|失败)[^\n]*\n/,
    );
    const lines = output.split("\n").filter((line) => line.includes("Tickstride 插值"));
    if (lines.some((line) => line.includes("插值失败"))) throw Error(lines.join("\n"));
    console.log(lines.join("\n"));
    if (command === "capture") {
      const input = join(dir, "cells.bin");
      await Bun.write(latest, input);
      console.log(input);
    }
  });
}

main(Bun.argv.slice(2)).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
