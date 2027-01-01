import { resolve } from "node:path";

export function forgeArgs(version: string) {
  return `libraries/net/minecraftforge/forge/${version}/unix_args.txt`;
}

export async function forgeArguments(dir: string) {
  const script = await Bun.file(resolve(dir, "run.sh")).text();
  const launch = script.match(
    /@libraries\/net\/minecraftforge\/forge\/[^\s]+\/unix_args\.txt/,
  )?.[0];
  if (!launch) throw Error("无法识别 Forge 参数文件，请用整合包原有方式启动并使用 --pid 采样");
  return launch;
}
