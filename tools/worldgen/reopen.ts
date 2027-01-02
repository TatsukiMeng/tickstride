import { copyFile, cp, symlink } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { forgeArgs } from "../forge";
import type { WorldgenResult } from "../worldgen-report";
import { exclusive, probe } from "./host";
import { localReport } from "./offline";
import type { Scenario } from "./options";
import { cloneOptions, copyPack, jvm, provenance, runServer } from "./run";
import { inspect } from "./save";

export async function reopen(args: string[], signal: AbortSignal) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { plan: { type: "boolean" } },
  });
  if (positionals.length !== 1) throw Error("用法：reopen 原始报告 [--plan]");
  const source = resolve(positionals[0]);
  const { scenario }: { scenario: Scenario } = await Bun.file(
    join(source, "environment.json"),
  ).json();
  const { mods, experiments, mode, aquifer }: WorldgenResult = await Bun.file(
    join(source, "worldgen.json"),
  ).json();
  if (!mods.tickstride || experiments?.length || mode !== "forge" || aquifer !== "vanilla")
    throw Error("重进需要加载 Tickstride 正式 JAR 且关闭测试模组的实验优化");
  const test = basename(probe());
  const launch = "@" + forgeArgs(mods.minecraft + "-" + mods.forge);
  const snapshot = join(source, "world");
  console.log(
    `复制 ${source} 的存档、模组与配置，移除 ${test}，启动一次 ${scenario.pack ?? "Forge"}，验证 Tickstride ${mods.tickstride} 和四区抽查点。`,
  );
  if (values.plan) return;
  await exclusive(async () => {
    const before = await inspect([source], signal);
    const dir = await localReport("reopen");
    console.log("重进副本 " + dir);
    for (const name of ["libraries", "eula.txt"])
      await symlink(join(source, name), join(dir, name));
    await copyPack(source, dir, test);
    await copyFile(join(source, "server.properties"), join(dir, "server.properties"));
    await cp(snapshot, join(dir, "world"), cloneOptions);
    const command = [
      ...jvm(scenario),
      ...scenario.flags.filter((flag) => flag.startsWith("-Dtickstride.worldgen.")),
      launch,
      "--nogui",
    ];
    await Bun.write(
      join(dir, "environment.json"),
      JSON.stringify({ ...(await provenance()), args: command, snapshot, source }),
    );
    await runServer(dir, command, signal, async (server) => {
      const check = async (command: string) => {
        signal.throwIfAborted();
        const output = await server.exec(
          command,
          /Tickstride [^\n]+\n|Test failed|not loaded|Incorrect argument|Unknown block/,
        );
        if (!output.includes("Tickstride " + mods.tickstride + "\n"))
          throw Error(command + " 失败 " + output.slice(-300));
      };
      await check("tickstride version");
      const chunks = new Set(before.points.map(({ x, z }) => x + " " + z));
      for (const xz of chunks) await server.exec("forceload add " + xz, /Marked chunk/);
      for (const { x, y, z, state } of before.points)
        await check(`execute if block ${x} ${y} ${z} ${state} run tickstride version`);
      for (const xz of chunks) await server.exec("forceload remove " + xz, /Unmarked chunk/);
    });
    const { dir: report, changes } = await inspect([source, dir], signal);
    const passed = Object.values(changes!).every((items) => items.length === 0);
    await Bun.write(
      join(dir, "reopen.json"),
      JSON.stringify(
        { source, report, version: mods.tickstride, checked: before.points.length, passed },
        null,
        2,
      ),
    );
    if (!passed) throw Error("保存后出现变化，见 " + join(report, "changes.json"));
    console.log(`重进检查通过，已核对 ${before.points.length} 处方块，副本 ${dir}`);
  });
}
