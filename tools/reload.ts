import { existsSync } from "node:fs";
import { join } from "node:path";

const name = Bun.argv[2];
if (!name || !/^io\.github\.tatsukimeng\.tickstride\.(\w+\.)*\w+$/.test(name)) {
  console.error("用法：./dev reload <Tickstride 完整类名>");
  process.exit(2);
}
const relative = name.replaceAll(".", "/") + ".class";
const file = [
  join(process.env.TICKSTRIDE_TARGET!, process.env.CLASSES!),
  "core/build/classes/java/main",
]
  .map((dir) => join(dir, relative))
  .find((path) => existsSync(path));
if (!file) {
  console.error("找不到编译后的类文件：" + relative);
  process.exit(1);
}
const jdb = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin/jdb") : "jdb";
const proc = Bun.spawn([jdb, "-attach", "127.0.0.1:5005"], {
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
if (
  status ||
  err ||
  /error|exception|failed|not found|no such|unable|invalid|not a valid|must specify/i.test(out)
) {
  process.exit(1);
}
console.log("请在服务端控制台再次触发修改过的逻辑，确认热替换生效。");
