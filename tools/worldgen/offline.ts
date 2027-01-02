import { mkdir, mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { reports, target } from "./host";

export async function localReport(kind: string) {
  await mkdir(reports, { recursive: true });
  return mkdtemp(join(reports, "worldgen-" + kind + "-"));
}

// NBT 和区域文件由目标版本读取，输入和结果写在独立目录。
export async function offline(task: string, dir: string, signal: AbortSignal) {
  const proc = Bun.spawn(
    [join(target, process.env.WRAPPER!), "-p", target, "-q", task, "-PsnapshotDir=" + dir],
    { stdout: "inherit", stderr: "inherit", signal },
  );
  if (await proc.exited) throw Error("离线核对失败，输入记录在 " + dir);
}
