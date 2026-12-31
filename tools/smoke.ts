import { Console } from "./console";
import { resolve } from "node:path";
const dir = resolve(".local/servers/smoke");
const server = new Console(dir);
const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, "bin/java") : "java";
const forge = (await Bun.file(dir + "/forge.txt").text()).trim();
const args = "libraries/net/minecraftforge/forge/" + forge + "/unix_args.txt";
if (!(await Bun.file(dir + "/" + args).exists())) {
  const url =
    "https://maven.minecraftforge.net/net/minecraftforge/forge/" +
    forge +
    "/forge-" +
    forge +
    "-installer.jar";
  const response = await fetch(url);
  if (!response.ok) throw Error("Forge installer: HTTP " + response.status);
  await Bun.write(dir + "/installer.jar", response);
  const status = await Bun.spawn([java, "-jar", "installer.jar", "--installServer"], {
    cwd: dir,
    stdout: "inherit",
    stderr: "inherit",
  }).exited;
  if (status) throw Error("Forge installer exited " + status);
}
if (!(await Bun.file(dir + "/eula.txt").exists()))
  throw Error("Read https://aka.ms/MinecraftEULA before setting eula=true in " + dir + "/eula.txt");
const properties = Bun.file(dir + "/server.properties");
if (!(await properties.exists()))
  await Bun.write(properties, "server-ip=127.0.0.1\nview-distance=4\nsimulation-distance=4\n");
const version = (await Bun.file(dir + "/version.txt").text()).trim();
await server.start([java, "@user_jvm_args.txt", "@" + args, "--nogui", "--port", "25586"], dir);
try {
  const output = await server.exec("tickstride version", /Tickstride [^\n]+\n/);
  console.log(output.trim());
  if (!output.includes("Tickstride " + version + "\n")) throw Error("Expected " + version);
} finally {
  await server.stop();
}
