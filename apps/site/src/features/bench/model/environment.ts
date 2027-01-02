import type { Run, Summary, Environment, Detail } from "@results/model";
import { loaderName } from "./measure";
export type Fields = Map<string, string>;
const gib = (bytes: number) => Number((bytes / 2 ** 30).toFixed(2)) + " GiB";
function workers(runs?: Run[]) {
  return [...new Set(runs?.map((r) => r.generationWorkers).filter((n) => n !== undefined))].join(
    "、",
  );
}
export function specifications(set: Summary, env: Environment, detail?: Detail) {
  const rows: Fields = new Map();
  function line(label: string, ...parts: (string | number | undefined | false)[]) {
    const value = parts.filter((x) => x !== undefined && x !== false && x !== "").join(" · ");
    if (value) rows.set(label, value);
  }
  const { baseline, candidate } = detail?.row ?? {};
  const a = workers(baseline?.runs),
    b = workers(candidate?.runs);
  const threads =
    a && a === b
      ? b + " 个工作线程"
      : [a && set.comparison[0] + " " + a, b && set.comparison[1] + " " + b]
          .filter(Boolean)
          .join(" / ");
  const { view, simulation } = set.input;
  const cpu = env.logicalProcessors ? env.logicalProcessors + " 个逻辑处理器" : undefined;
  line("处理器", env.cpu, env.physicalCores && env.physicalCores + " 核", cpu);
  for (const c of env.clusters ?? [])
    line(
      c.name,
      c.cores + " 核",
      c.threads && c.threads + " 线程",
      c.mhz && c.mhz + " MHz",
      c.cacheKiB && "L2 " + c.cacheKiB + " KiB",
    );
  line(
    "系统内存",
    env.memoryBytes && gib(env.memoryBytes),
    env.memoryType,
    env.memoryRateMTs && env.memoryRateMTs + " MT/s",
    env.memoryChannels && env.memoryChannels + " 通道",
  );
  line("系统", env.os, env.osVersion, env.hostArch?.toUpperCase());
  line("采集进程", env.collectorArch.toUpperCase());
  line("运行环境", env.execution, env.guestOS, env.guestArch, env.vcpus && env.vcpus + " vCPU");
  line("处理器配额", env.cpuQuota && env.cpuQuota + " 核", env.cpuSet && "可用核心 " + env.cpuSet);
  line("内存上限", env.memoryLimitBytes && gib(env.memoryLimitBytes));
  const runs = [...(baseline?.runs ?? []), ...(candidate?.runs ?? [])];
  const power = [...new Set(runs.map((r) => r.power).filter(Boolean))];
  const recorded = runs.filter((r) => r.power).length;
  line(
    "电源",
    env.power ?? power.join("、"),
    recorded > 0 && recorded < runs.length && "有记录的 " + recorded + " 个进程",
  );
  line("存储", env.storage);
  line("Java", env.java, env.javaArch);
  line("JVM 可用处理器", env.processors);
  line("垃圾收集器", env.gc);
  line(
    "堆内存设置",
    [
      env.xmsMiB && "初始 " + gib(env.xmsMiB * 2 ** 20),
      env.xmxMiB && "最大 " + gib(env.xmxMiB * 2 ** 20),
    ]
      .filter(Boolean)
      .join("，"),
  );
  line("世界生成", detail?.row.mods.c2meforge && "C2ME Forge", threads);
  if (view && view === simulation) line("视距和模拟距离", "均为 " + view + " 个区块");
  else {
    line("视距", view && view + " 个区块");
    line("模拟距离", simulation && simulation + " 个区块");
  }
  line(
    "GPU",
    env.gpu,
    env.gpuMemory,
    env.driver,
    env.backend ?? (env.gpu ? "本次使用 CPU" : undefined),
  );
  const manual: Record<string, string> = {
    physicalCores: "物理核心数",
    clusters: "核心分组",
    hostArch: "主机架构",
    osVersion: "系统版本",
    execution: "运行方式",
  };
  line("补录信息", env.manualFields?.map((k) => manual[k] ?? k).join("、"), env.note);
  return rows;
}

export function withVersion(set: Summary, fields: Fields): Fields {
  return new Map([["游戏和加载器", set.game + " · " + loaderName(set)], ...fields]);
}
export function differences(first: Fields, second: Fields) {
  return [...new Set([...first.keys(), ...second.keys()])]
    .map((key) => ({
      key,
      a: first.get(key) ?? "未记录",
      b: second.get(key) ?? "未记录",
      different: first.get(key) !== second.get(key),
    }))
    .toSorted((a, b) => Number(b.different) - Number(a.different));
}
