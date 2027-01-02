import { join } from "node:path";
import { invoke } from "./recording";
import { matrix } from "./worldgen/matrix";
import { audit } from "./worldgen/audit";
import { samples } from "./worldgen/samples";
import { structures } from "./worldgen/structures";
import { reopen } from "./worldgen/reopen";
import { save } from "./worldgen/save";
import { diff } from "./worldgen/diff";
import { buildProbe, exclusive, interruption, java } from "./worldgen/host";
import { checkReference, scenario } from "./worldgen/options";
import { queries, queryInputs, querySnapshot } from "./worldgen/queries";
import { pair, resume } from "./worldgen/queue";
import { installation, provenance, runWorldgen } from "./worldgen/run";

const placements = "placements 顶层类型 诊断目录 [其他诊断目录…]";

async function main(args: string[]) {
  if (args[0] === "samples") return samples(args.slice(1));
  if (args[0] === "structures") return structures(args.slice(1));
  if (args[0] === "placements") {
    if (args.length < 3) throw Error("用法：./dev benchmark suite worldgen " + placements);
    console.log(await invoke([java, "tools/WorldgenSummary.java", ...args]));
    return;
  }
  const signal = interruption();
  if (args[0] === "audit") return audit(args.slice(1), signal);
  if (args[0] === "matrix") return matrix(args.slice(1), signal);
  if (args[0] === "reopen") return reopen(args.slice(1), signal);
  if (args[0] === "save") return save(args.slice(1), signal);
  if (args[0] === "diff") return diff(args.slice(1), signal);
  if (args[0] === "pair") return pair(args.slice(1), signal);
  if (args[0] === "status" || args[0] === "resume")
    return resume(args.slice(1), signal, args[0] === "status");
  if (args[0] === "--help") {
    console.log(
      "用法：./dev benchmark suite worldgen [--timing | --detail | --verify-noise | --trace-queries | --structures | --samples] [--reference 目录] [--sites] [--pack 实例] [--disable columns,biomes,blocks] [优化项] [模组 JAR…]",
    );
    console.log(
      "配对：pair [--plan] [--reuse] [--pairs 总对数] <A 参数> --vs <B 参数>\n查询：status 目录 [--paths]\n恢复：resume 目录 [--pairs 总对数] [--plan]",
    );
    console.log(
      "组件测试：queries [columns|biomes|blocks] [--reuse 组件报告目录] [--disable columns,biomes,blocks] [模组 JAR…]",
    );
    console.log(
      "多组合：matrix plan|run 本机清单.json，matrix status|resume|export 队列目录。plan、run、resume 可选 --only timing|recording|queries，启动可加 --allow-battery，status 可加 --paths。",
    );
    console.log("离线复核：audit 本机清单.json [其他清单…]");
    console.log("重进副本：reopen 原始报告 [--plan]");
    console.log("存档检查：save 原始报告 [对照目录] [--at X,Y,Z] [--structure 注册名]");
    console.log("离线核对：diff [--added tickstride] 候选目录 主基准目录 [重复基准目录…]");
    console.log(
      "结构分析：structures 诊断目录 [--id 注册名 | --namespace 模组] [--area 序号 | --chunk X,Z]",
    );
    console.log("CPU 采样：samples 诊断目录 [--kind 事件类型] [--id 注册名] [--frame 栈帧片段]");
    console.log("装饰分析：" + placements);
    return;
  }
  const component = args[0] === "queries" ? queryInputs(args.slice(1)) : undefined;
  const input = component ?? scenario(args);
  const snapshot = component ? await querySnapshot(component) : undefined;
  if (!component) await checkReference(input);
  await exclusive(async () => {
    const server = await installation(input.pack);
    const probe = await buildProbe(signal);
    const environment = await provenance();
    const runtime = { installation: server, probe, environment, snapshot };
    if (component) return queries(component, runtime, signal);
    const { dir } = await runWorldgen(input, runtime, signal);
    console.log(await Bun.file(join(dir, "report.md")).text());
  });
}

main(Bun.argv.slice(2)).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
