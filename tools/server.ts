import { resolve } from "node:path";
import { Console } from "./console";

const [command, ...args] = Bun.argv.slice(2);
const root = resolve(process.env.DEV_STATE!);
const server = new Console(root);
const target = process.env.TICKSTRIDE_TARGET!;
async function main() {
  switch (command) {
    case "restart":
    case "start": {
      if (command === "restart") await server.stop();
      const properties = Bun.file(resolve(target, process.env.RUN_DIR!, "server.properties"));
      if (!(await properties.exists())) await Bun.write(properties, "server-ip=127.0.0.1\n");
      await server.start(
        [
          resolve(target, process.env.WRAPPER!),
          "-p",
          resolve(target),
          process.env.SERVER_TASK!,
          "--console=plain",
          ...args,
        ],
        process.cwd(),
      );
      console.log("已就绪");
      break;
    }
    case "status":
      console.log(server.active() ? "运行中" : "已停止");
      break;
    case "stop":
      await server.stop();
      console.log("已停止");
      break;
    case "logs":
      process.exitCode = await Bun.spawn(["tail", "-n", "50", ...args, server.log], {
        stdout: "inherit",
        stderr: "inherit",
      }).exited;
      break;
    case "exec":
      console.log((await server.exec(args.join(" "))).trim());
      break;
    default:
      throw Error("用法：./dev server start|restart|status|stop|logs|exec");
  }
}
main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
