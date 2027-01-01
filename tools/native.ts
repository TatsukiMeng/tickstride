import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const cwd = join(root, "native");
const env = { ...process.env, CARGO_TARGET_DIR: join(cwd, "target") };

function run(...cmd: string[]) {
  const proc = Bun.spawnSync(cmd, { cwd, env, stdout: "inherit", stderr: "inherit" });
  if (!proc.success) process.exit(proc.exitCode || 1);
}

function jdk(tool: string) {
  return process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin", tool) : tool;
}

const [action, ...args] = Bun.argv.slice(2);
switch (action) {
  case "format":
    run("cargo", "fmt", "--all");
    process.exit(0);
  case "check":
    run("cargo", "fmt", "--all", "--check");
    run("cargo", "clippy", "--workspace", "--all-targets", "--locked", "--", "-D", "warnings");
    run("cargo", "test", "--workspace", "--locked");
    break;
  case "bench":
  case "build":
  case "gametest":
    break;
  default:
    console.error("用法：bun tools/native.ts build|check|bench|gametest|format");
    process.exit(2);
}

// 以编译器的宿主 ABI 为准，避免把工具进程的架构当作 JVM 架构。
const host = Bun.spawnSync(["rustc", "--print", "host-tuple"], { cwd, env, stderr: "inherit" });
if (!host.success) process.exit(1);
const triple = host.stdout.toString().trim();
const out = join(env.CARGO_TARGET_DIR, triple);
const library = join(out, "release");
run("cargo", "build", "--locked", "--release", "--target", triple, "-p", "tickstride-jni");
console.log("本机动态库目录 " + library);
if (action === "gametest") {
  const target =
    process.env.TICKSTRIDE_TARGET ??
    join("targets", (await Bun.file(join(root, "targets/default")).text()).trim());
  const project = resolve(root, target);
  run(
    jdk("java"),
    "-jar",
    join(project, "gradle/wrapper/gradle-wrapper.jar"),
    "-p",
    project,
    "runGameTestServer",
    "-PtickstrideNative=" + library,
    ...args,
  );
} else if (action !== "build") {
  const classes = join(out, "java");
  run(
    jdk("javac"),
    "--release",
    "17",
    "-encoding",
    "UTF-8",
    "-Xlint:all",
    "-Werror",
    "-d",
    classes,
    "-sourcepath",
    "java",
    "test/BatchCheck.java",
  );
  const check = action === "check";
  run(
    jdk("java"),
    "-Dfile.encoding=UTF-8",
    ...(check ? ["-Xcheck:jni"] : []),
    "-cp",
    classes,
    "BatchCheck",
    library,
    ...(check ? [] : ["bench"]),
  );
}
