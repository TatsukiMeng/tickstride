import { resolve } from "node:path";
import { Console } from "./console";

const [command, ...args] = Bun.argv.slice(2);
const root = resolve(".local/dev-server");
const server = new Console(root);
const target = process.env.TICKSTRIDE_TARGET!;
const jdk = process.env.JAVA_HOME;
const tool = (name: string) => (jdk ? resolve(jdk, "bin", name) : name);
async function diagnose(...options: string[]) {
  if (!server.active()) throw Error("Server stopped");
  const pid = (await Bun.file(target + "/run/tickstride.pid").text()).trim();
  const proc = Bun.spawn([tool("jcmd"), pid, ...options], { stdout: "inherit", stderr: "inherit" });
  process.exitCode = await proc.exited;
}
async function main() {
  switch (command) {
    case "restart":
    case "start": {
      if (command === "restart") await server.stop();
      const properties = Bun.file(target + "/run/server.properties");
      if (!(await properties.exists())) await Bun.write(properties, "server-ip=127.0.0.1\n");
      await server.start(
        [
          resolve(target, "gradlew"),
          "-p",
          resolve(target),
          "runServer",
          "--console=plain",
          ...args,
        ],
        process.cwd(),
      );
      console.log("ready");
      break;
    }
    case "status":
      console.log(server.active() ? "running" : "stopped");
      break;
    case "stop":
      await server.stop();
      console.log("stopped");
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
    case "threads":
      await diagnose("Thread.print");
      break;
    case "heap":
      await diagnose("GC.heap_info");
      break;
    case "profile": {
      if (args[0] === "start") await diagnose("JFR.start", "name=Tickstride", "settings=profile");
      else if (args[0] === "stop")
        await diagnose(
          "JFR.stop",
          "name=Tickstride",
          "filename=" + resolve(root, "profile-" + Date.now() + ".jfr"),
        );
      else throw Error("Usage: ./dev profile start|stop");
      break;
    }
    default:
      throw Error("Usage: ./dev server start|restart|status|stop|logs|exec");
  }
}
main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
