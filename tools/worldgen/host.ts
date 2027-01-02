import { mkdir, readlink, symlink, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { invoke } from "../recording";

const env = process.env;
export const java = env.JAVA_HOME ? join(env.JAVA_HOME, "bin/java") : "java";
export const target = env.TICKSTRIDE_TARGET!;
export const reports = resolve(".local/reports");
export const probe = () => resolve(target, env.TEST_JAR!);

export function checkPower(source: string) {
  if (source.includes("Battery Power"))
    throw Error("Mac 正在使用电池，已停止启动新实验。接电后可继续。");
}
export async function requirePower(allowBattery = false) {
  if (!allowBattery && process.platform === "darwin")
    checkPower(await invoke(["pmset", "-g", "batt"]));
}

export async function buildProbe(
  signal: AbortSignal,
  { withMod = false, allowBattery = false } = {},
) {
  signal.throwIfAborted();
  await requirePower(allowBattery);
  const proc = Bun.spawn(
    [
      join(target, env.WRAPPER!),
      "-p",
      target,
      ...(withMod ? ["packArtifact"] : []),
      "renameGameTestJar",
    ],
    {
      stdout: "inherit",
      stderr: "inherit",
      signal,
    },
  );
  if (await proc.exited) throw Error("构建实验 JAR 失败");
  signal.throwIfAborted();
  return probe();
}

export function interruption() {
  const controller = new AbortController();
  const abort = () => controller.abort(Error("实验中断，已保留结果"));
  process.once("SIGINT", abort);
  process.once("SIGTERM", abort);
  return controller.signal;
}

// 两个独立终端同时计时会改变线程池的可用算力。链接原子发布 PID，异常退出不占用下一次实验。
export async function exclusive<T>(task: () => Promise<T>, dir = reports) {
  await mkdir(dir, { recursive: true });
  const lock = join(dir, "worldgen.lock");
  const acquire = () => symlink(String(process.pid), lock);
  try {
    await acquire();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const owner = Number(await readlink(lock));
    try {
      process.kill(owner, 0);
      throw Error("已有世界生成实验在执行，PID " + owner);
    } catch (busy) {
      if ((busy as NodeJS.ErrnoException).code !== "ESRCH") throw busy;
    }
    await unlink(lock);
    await acquire();
  }
  try {
    return await task();
  } finally {
    await unlink(lock);
  }
}
