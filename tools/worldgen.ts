import { join } from "node:path";
import { buildProbe, exclusive, interruption } from "./worldgen/host";
import { checkReference, scenario } from "./worldgen/options";
import { installation, provenance, runWorldgen } from "./worldgen/run";

async function main(args: string[]) {
  const signal = interruption();
  if (args[0] === "--help") {
    console.log(
      "用法：./dev benchmark suite worldgen [--timing | --detail | --verify-noise] [--reference 目录] [--pack 实例] [优化项] [模组 JAR…]",
    );
    return;
  }
  const input = scenario(args);
  await checkReference(input);
  await exclusive(async () => {
    const server = await installation(input.pack);
    const probe = await buildProbe(signal);
    const environment = await provenance();
    const { dir } = await runWorldgen(input, { installation: server, probe, environment }, signal);
    console.log(await Bun.file(join(dir, "report.md")).text());
  });
}

main(Bun.argv.slice(2)).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
