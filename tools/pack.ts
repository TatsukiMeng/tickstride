import { resolve } from "node:path";
import { copyFile, unlink } from "node:fs/promises";
import { constants } from "node:fs";
import { Console } from "./console";

async function forgeArguments(dir: string) {
  const script = await Bun.file(resolve(dir, "run.sh")).text();
  const launch = script.match(
    /@libraries\/net\/minecraftforge\/forge\/[^\s]+\/unix_args\.txt/,
  )?.[0];
  if (!launch) throw Error("无法识别 Forge 参数文件，请用整合包原有方式启动并使用 --pid 采样");
  return launch;
}
async function main() {
  const [name, action, ...args] = Bun.argv.slice(2);
  if (!name || !/^[a-zA-Z0-9_-]+$/.test(name) || name.toLowerCase() === "smoke")
    throw Error("请指定 .local/servers 下的独立整合包目录名");
  const dir = resolve(".local/servers", name);
  const server = new Console(dir);
  const mod = resolve(dir, "mods/tickstride.jar");
  const pid = resolve(dir, "tickstride.pid");
  const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, "bin/java") : "java";
  switch (action) {
    case "start": {
      const launch = await forgeArguments(dir);
      const properties = await Bun.file(resolve(dir, "server.properties")).text();
      if (!/^server-ip=127\.0\.0\.1\s*$/m.test(properties))
        throw Error("请在测试副本设置 server-ip=127.0.0.1");
      await server.start(
        [java, "@user_jvm_args.txt", launch, "--nogui", "--pidFile", "tickstride.pid"],
        dir,
      );
      console.log("已就绪，PID " + (await Bun.file(pid).text()));
      break;
    }
    case "status":
      console.log(server.active() ? "运行中" : "已停止");
      break;
    case "stop":
      await server.stop();
      break;
    case "exec":
      console.log((await server.exec(args.join(" "))).trim());
      break;
    case "install":
    case "remove": {
      if (server.active()) throw Error("请先停服");
      const owned = resolve(dir, ".tickstride-installed");
      if (action === "install") {
        await copyFile(args.at(-1)!, mod, constants.COPYFILE_EXCL);
        await Bun.write(owned, "tickstride.jar");
      } else {
        if (!(await Bun.file(owned).exists())) throw Error("此实例没有通过工具安装 Tickstride");
        await unlink(mod);
        await unlink(owned);
      }
      break;
    }
    default:
      throw Error("用法：./dev pack <实例> start|status|exec|stop|install|remove");
  }
}
main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
