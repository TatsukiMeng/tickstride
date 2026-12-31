import { mkdir, mkdtemp } from "node:fs/promises";
import { basename, resolve } from "node:path";
import {
  argsFor,
  compare,
  hotspots,
  invoke,
  jcmd,
  jvmPid,
  machine,
  report,
  start,
  stop,
  summarize,
  type Summary,
} from "./recording";

async function run(pid: string, scenario: string, seconds: number, label?: string) {
  if (!scenario || !Number.isInteger(seconds) || seconds < 1 || seconds * 1000 > 2147483647)
    throw Error("用法：./dev benchmark run <场景> --seconds <正整数> [--pid PID] [--label 说明]");
  await mkdir(".local/reports", { recursive: true });
  const dir = await mkdtemp(".local/reports/" + Date.now() + "-");
  const file = resolve(dir, "recording.jfr");
  const env = {
    scenario,
    seconds,
    label,
    pid,
    ...machine(),
    commit: await invoke(["git", "rev-parse", "HEAD"]),
    dirty: !!(await invoke(["git", "status", "--porcelain"])),
    started: new Date().toISOString(),
  };
  await Bun.write(dir + "/environment.json", JSON.stringify(env, null, 2));
  console.log(dir);
  const name = "Tickstride-" + basename(dir);
  await start(pid, name);
  let interrupted = false;
  let finish!: () => void;
  const wait = new Promise<void>((done) => {
    finish = done;
  });
  const timer = setTimeout(finish, seconds * 1000);
  const interrupt = () => {
    interrupted = true;
    finish();
  };
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  await wait;
  clearTimeout(timer);
  process.off("SIGINT", interrupt);
  process.off("SIGTERM", interrupt);
  await stop(pid, file, name);
  if (interrupted) throw Error("采样已中断，保留部分录制：" + file);
  const s = await summarize(file);
  await Bun.write(dir + "/metrics.json", JSON.stringify(s, null, 2));
  await Bun.write(dir + "/report.md", report(s) + "\n");
  console.log("报告已生成：" + dir + "/report.md");
}
async function main() {
  const [group, ...rest] = Bun.argv.slice(2);
  const { values, positionals } = argsFor(rest);
  const [cmd, a, b] = positionals;
  if (group === "benchmark") {
    if (cmd === "run" && a && !b)
      return run(await jvmPid(values.pid), a, Number(values.seconds ?? 30), values.label);
    if (cmd !== "compare" || !a || !b)
      throw Error("用法：./dev benchmark run <场景> | compare <基线目录> <候选目录>");
    const read = async (dir: string) => ({
      env: await Bun.file(dir + "/environment.json").json(),
      summary: (await Bun.file(dir + "/metrics.json").json()) as Summary,
    });
    const left = await read(a),
      right = await read(b);
    for (const key of [
      "scenario",
      "seconds",
      "cpu",
      "cores",
      "memory",
      "os",
      "arch",
      "label",
      "commit",
      "dirty",
    ]) {
      if (left.env[key] !== right.env[key])
        console.log(key + " 不同：" + left.env[key] + " / " + right.env[key]);
    }
    if (left.summary.vm !== right.summary.vm) console.log("JVM 版本不同");
    console.log(compare(left.summary, right.summary));
    return;
  }
  if (group === "profile") {
    if (cmd === "report" && a) return console.log(report(await summarize(a)));
    if (cmd === "hotspots" && a) return console.log(hotspots(await summarize(a)));
    if (cmd === "compare" && a && b)
      return console.log(compare(await summarize(a), await summarize(b)));
    if (cmd === "start") return console.log(await start(await jvmPid(values.pid)));
    if (cmd === "stop") {
      const pid = await jvmPid(values.pid);
      const dir = values.pid ? ".local/profiles" : process.env.DEV_STATE!;
      await mkdir(dir, { recursive: true });
      return console.log(await stop(pid, dir + "/profile-" + Date.now() + ".jfr"));
    }
    throw Error(
      "用法：./dev profile start|stop [--pid PID] | report|hotspots <录制> | compare <基线> <候选>",
    );
  }
  console.log(
    await jcmd(await jvmPid(values.pid), group === "threads" ? "Thread.print" : "GC.heap_info"),
  );
}
main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
