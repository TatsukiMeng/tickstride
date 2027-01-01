import { existsSync } from "node:fs";
import { join } from "node:path";
import { redefine } from "./redefine";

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
await redefine(name, file, 5005);
console.log("请在服务端控制台再次触发修改过的逻辑，确认热替换生效。");
