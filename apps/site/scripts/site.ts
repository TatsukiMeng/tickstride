import { resolve } from "node:path";
import { generate } from "./generate";

const site = resolve(import.meta.dir, "..");
const root = resolve(site, "../..");
const [cmd = "dev", ...args] = Bun.argv.slice(2);
async function run(argv: string[], cwd = site) {
  const p = Bun.spawn(argv, { cwd, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
  const code = await p.exited;
  if (code !== 0) process.exit(code);
}
try {
  if (!["dev", "preview", "build", "check", "readme"].includes(cmd))
    throw Error("用法：./dev site dev|build|preview|check|readme");
  if (cmd !== "preview") await generate(cmd);
  if (cmd === "check") {
    const sources = [
      "apps/site/src",
      "apps/site/scripts",
      "apps/site/tests",
      "apps/site/vite.config.ts",
      "apps/site/vite.preview.ts",
    ];
    await run(
      [
        "bun",
        "run",
        "oxlint",
        "--deny-warnings",
        "--ignore-pattern",
        "**/routeTree.gen.ts",
        ...sources,
      ],
      root,
    );
    await run(["bun", "run", "oxfmt", "--check", ...sources, "!**/routeTree.gen.ts"], root);
    await run(["bun", "run", "build"]);
    await run(["bun", "run", "typecheck"]);
    await run(["bun", "test", "./tools/results/", "./apps/site/tests/"], root);
  } else if (cmd !== "readme") await run(["bun", "run", cmd, ...args]);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
}
