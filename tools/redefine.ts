import { join } from "node:path";

export async function redefine(name: string, file: string, port: number) {
  const jdb = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin/jdb") : "jdb";
  const proc = Bun.spawn([jdb, "-attach", "127.0.0.1:" + port], {
    stdin: new Blob([`redefine ${name} ${file}\nexit\n`]),
    stderr: "pipe",
    stdout: "pipe",
  });
  const [out, err, status] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  console.log(out + err);
  if (out.includes("No class named"))
    throw Error(`目标 JVM 尚未加载 ${name}，请先触发该类的方法再热替换`);
  if (
    status ||
    err ||
    /error|exception|failed|not found|no such|unable|invalid|not a valid|must specify/i.test(out)
  ) {
    throw Error("热替换失败，请查看 jdb 输出");
  }
}
