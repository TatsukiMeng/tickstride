import { join } from "node:path";

const name = Bun.argv[2];
if (!name || !/^io\.github\.tatsukimeng\.tickstride\.(\w+\.)*\w+$/.test(name)) {
  console.error("Usage: ./dev reload <fully-qualified Tickstride class>");
  process.exit(2);
}
const relative = name.replaceAll(".", "/") + ".class";
const target = "targets/1.20.1/forge";
const file = join(
  name.includes(".tickstride.forge.")
    ? join(target, "build/sourceSets/main")
    : "core/build/classes/java/main",
  relative,
);
if (!(await Bun.file(file).exists())) {
  console.error("Missing compiled class: " + file);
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
console.log("Recheck the changed behavior in the server console.");
