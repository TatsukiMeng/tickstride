import { constants } from "node:fs";
import { copyFile, unlink } from "node:fs/promises";
import { forgeArgs } from "./forge";
import { Console } from "./console";
import { resolve } from "node:path";
const dir = resolve(process.env.SMOKE_DIR!);
const server = new Console(dir);
const java = process.env.JAVA_HOME ? resolve(process.env.JAVA_HOME, "bin/java") : "java";
const forge = (await Bun.file(dir + "/forge.txt").text()).trim();
const args = forgeArgs(forge);
if (!(await Bun.file(dir + "/" + args).exists())) {
  const url =
    "https://maven.minecraftforge.net/net/minecraftforge/forge/" +
    forge +
    "/forge-" +
    forge +
    "-installer.jar";
  const response = await fetch(url);
  if (!response.ok) throw Error("下载 Forge 安装器失败，HTTP " + response.status);
  await Bun.write(dir + "/installer.jar", response);
  const status = await Bun.spawn([java, "-jar", "installer.jar", "--installServer"], {
    cwd: dir,
    stdout: "inherit",
    stderr: "inherit",
  }).exited;
  if (status) throw Error("Forge 安装器退出，退出码为 " + status);
}
if (!(await Bun.file(dir + "/eula.txt").exists()))
  throw Error(
    "请阅读 Minecraft EULA（https://aka.ms/MinecraftEULA），同意后将 eula=true 写入 " +
      dir +
      "/eula.txt",
  );
const properties = Bun.file(dir + "/server.properties");
if (!(await properties.exists()))
  await Bun.write(properties, "server-ip=127.0.0.1\nview-distance=4\nsimulation-distance=4\n");
const version = (await Bun.file(dir + "/version.txt").text()).trim();
const probe = Bun.argv.includes("--mixin");
const testJar = resolve(dir, "mods/tickstride-tests.jar");
if (server.active()) throw Error("冒烟实例正在运行");
if (!probe && (await Bun.file(testJar).exists()))
  throw Error("冒烟实例中残留测试模组，请停服并移除 " + testJar);
if (probe) {
  await copyFile(
    resolve(process.env.TICKSTRIDE_TARGET!, process.env.TEST_JAR!),
    testJar,
    constants.COPYFILE_EXCL,
  );
}
try {
  // Forge 会将模组列表写入世界，探针使用自己的世界。
  const command = [java, "@user_jvm_args.txt", "@" + args, "--nogui", "--port", "25586"];
  if (probe) {
    command.splice(
      1,
      0,
      "-Dtickstride.structures=true",
      "-Dtickstride.traceQueries=true",
      "-Dtickstride.detail=true",
    );
    command.push("--world", "mixin-world");
  }
  await server.start(command, dir);
  if (probe) {
    const marker = "Tickstride 测试注入已触发";
    if (!(await Bun.file(server.log).text()).includes(marker)) throw Error("未命中服务端启动注入");
    console.log(marker);
  }
  const output = await server.exec("tickstride version", /Tickstride [^\n]+\n/);
  console.log(output.trim());
  if (!output.includes("Tickstride " + version + "\n"))
    throw Error("服务端版本不符，预期为 " + version);
} finally {
  await server.stop();
  if (probe) await unlink(testJar);
}
