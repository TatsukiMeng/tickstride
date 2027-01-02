import { resolve } from "node:path";
import { cpus, totalmem } from "node:os";
import { parseArgs } from "node:util";
import { Console } from "./console";

const java = (tool: string) =>
  process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, "bin", tool) : tool;
export async function jvmPid(value?: string) {
  if (value === undefined) {
    if (!new Console(process.env.DEV_STATE!).active()) throw Error("服务端未运行");
    value = (
      await Bun.file(
        resolve(process.env.TICKSTRIDE_TARGET!, process.env.RUN_DIR!, "tickstride.pid"),
      ).text()
    ).trim();
  }
  if (!/^[1-9]\d*$/.test(value)) throw Error("请指定单个正整数 PID");
  return value;
}
export async function invoke(cmd: string[]) {
  const proc = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code) throw Error(err.trim() || out.trim() || "执行失败：" + cmd[0]);
  return out.trim();
}
export async function jcmd(pid: string, ...options: string[]) {
  const out = await invoke([java("jcmd"), pid, ...options]);
  if (
    /^\s*(?:Error:|Could not |No recording |The recording .*does not exist|Could not find|Recording.*already exists)/im.test(
      out,
    )
  )
    throw Error(out);
  return out;
}
export type Summary = { vm?: string; counts: Record<string, number> };
export async function summarize(file: string): Promise<Summary> {
  const text = await invoke([java("java"), "tools/RecordingSummary.java", resolve(file)]);
  const counts: Record<string, number> = {};
  let vm: string | undefined;
  for (const line of text.split("\n")) {
    const [key, val] = line.split("\t");
    if (key === "vm") vm = val;
    else if (key) counts[key] = Number(val);
  }
  return { vm, counts };
}
export function metrics({ counts: c }: Summary) {
  const seconds = c.spanMs / 1000;
  return {
    "事件跨度 (s)": seconds || null,
    执行样本数: c["jdk.ExecutionSample"] ?? 0,
    主线程执行样本数: c["thread:Server thread"] ?? 0,
    "Tick 事件数": c["minecraft.ServerTickTime"] ?? 0,
    "平滑 Tick 采样均值 (ms)": c["minecraft.ServerTickTime"]
      ? c.tickNs / c["minecraft.ServerTickTime"] / 1e6
      : null,
    "分配采样估算 (MiB/s)":
      seconds && c.allocationBytes ? c.allocationBytes / 1048576 / seconds : null,
    "GC 暂停 (ms/s)":
      seconds && c["jdk.GCPhasePause"] ? c["jdk.GCPhasePause.ns"] / 1e6 / seconds : null,
    "线程停放累计 (ms/s)":
      seconds && c["jdk.ThreadPark"] ? c["jdk.ThreadPark.ns"] / 1e6 / seconds : null,
    "监视器竞争累计 (ms/s)":
      seconds && c["jdk.JavaMonitorEnter"] ? c["jdk.JavaMonitorEnter.ns"] / 1e6 / seconds : null,
    "文件读取累计 (ms/s)":
      seconds && c["jdk.FileRead"] ? c["jdk.FileRead.ns"] / 1e6 / seconds : null,
    "文件写入累计 (ms/s)":
      seconds && c["jdk.FileWrite"] ? c["jdk.FileWrite.ns"] / 1e6 / seconds : null,
    区块阶段事件数: c["minecraft.ChunkGeneration"] ?? 0,
  };
}
const fmt = (n: number | null) => (n === null ? "无样本" : String(+n.toFixed(3)));
export function hotspots(s: Summary) {
  const lines = ["## 热点", "按执行样本的栈顶计数，不能换算为 CPU 使用率。"];
  for (const [prefix, title] of [
    ["hot", "全部线程"],
    ["main", "服务端主线程"],
    ["thread", "线程分布"],
    ["alloc", "分配估算（字节）"],
    ["stage", "区块阶段"],
  ]) {
    const entries = Object.entries(s.counts)
      .filter(([k]) => k.startsWith(prefix + ":"))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    lines.push(
      "",
      "### " + title,
      "",
      ...entries.map(([k, n]) => "- " + n + " · " + k.slice(prefix.length + 1)),
    );
    if (!entries.length) lines.push("无样本");
  }
  return lines.join("\n");
}
export function report(s: Summary) {
  return [
    "# JFR 采样报告",
    "",
    s.vm ?? "未知 JVM",
    "",
    ...Object.entries(metrics(s)).map(([k, v]) => "- " + k + "：" + fmt(v)),
    "",
    "Tick 是周期平滑值，不能推导逐 Tick P99。跨线程累计时间可重叠。事件数为零也可能是录制未启用该事件。",
    "",
    hotspots(s),
  ].join("\n");
}
export function compare(a: Summary, b: Summary) {
  const right = metrics(b);
  return [
    "| 指标 | 基线 | 候选 | 候选减基线 |",
    "| --- | ---: | ---: | ---: |",
    ...Object.entries(metrics(a)).map(([name, x]) => {
      const y = right[name as keyof typeof right];
      return (
        "| " +
        [name, fmt(x), fmt(y), x === null || y === null ? "—" : fmt(y - x)].join(" | ") +
        " |"
      );
    }),
    "",
    "样本数受窗口和采样设置影响。先核对负载与环境，再解释差异。",
  ].join("\n");
}
export async function start(pid: string, name = "Tickstride") {
  if (name === "Tickstride" && /\bname=Tickstride(?:\s|$)/.test(await jcmd(pid, "JFR.check")))
    throw Error("已有手动录制，请先执行 profile stop 停止该目标的录制");
  return jcmd(pid, "JFR.start", "name=" + name, "settings=profile");
}
export const stop = (pid: string, path: string, name = "Tickstride") =>
  jcmd(pid, "JFR.stop", "name=" + name, "filename=" + resolve(path));
export function argsFor(args: string[]) {
  return parseArgs({
    args,
    allowPositionals: true,
    options: { pid: { type: "string" }, seconds: { type: "string" }, label: { type: "string" } },
  });
}
export function machine() {
  const processors = cpus();
  return {
    cpu: processors[0]?.model,
    cores: processors.length,
    memory: totalmem(),
    arch: process.arch,
    os: process.platform,
  };
}
