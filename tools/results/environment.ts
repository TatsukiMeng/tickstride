import { existsSync, readFileSync } from "node:fs";
import { machine } from "../recording";
import type { Environment } from "./model";

function output(...args: string[]) {
  const p = Bun.spawnSync(args);
  return p.stdout.toString().trim();
}
const textFile = (path: string) =>
  existsSync(path) ? readFileSync(path, "utf8").trim() : undefined;

// 只读硬件描述和调度限制，不保存主机名、序列号和完整系统报告。
export function hostProperties() {
  if (process.platform === "darwin") {
    const clusterKeys = [0, 1].flatMap((i) =>
      ["name", "physicalcpu", "logicalcpu", "l2cachesize"].map((k) => "hw.perflevel" + i + "." + k),
    );
    const info = Object.fromEntries(
      output(
        "sysctl",
        "-i",
        "hw.machine",
        "hw.physicalcpu",
        "kern.osproductversion",
        "sysctl.proc_translated",
        ...clusterKeys,
      )
        .split("\n")
        .map((s) => s.split(": ")),
    );
    const clusters = [0, 1].flatMap((i) => {
      const key = "hw.perflevel" + i + ".";
      const name = info[key + "name"];
      return name
        ? [
            {
              name,
              cores: +info[key + "physicalcpu"],
              threads: +info[key + "logicalcpu"],
              cacheKiB: info[key + "l2cachesize"] ? +info[key + "l2cachesize"] / 1024 : undefined,
            },
          ]
        : [];
    });
    return {
      osVersion: info["kern.osproductversion"],
      hostArch: info["sysctl.proc_translated"] === "1" ? "arm64" : info["hw.machine"],
      physicalCores: +info["hw.physicalcpu"],
      clusters,
      execution: info["sysctl.proc_translated"] === "1" ? "Rosetta" : "原生",
    };
  }
  if (process.platform === "linux") {
    const cpus = textFile("/proc/cpuinfo")
      ?.split(/\n\s*\n/)
      .map((block) => [
        block.match(/physical id\s*:\s*(\d+)/)?.[1],
        block.match(/core id\s*:\s*(\d+)/)?.[1],
      ]);
    const distribution = textFile("/etc/os-release")?.match(/^PRETTY_NAME="?([^"\n]+)/m)?.[1];
    return {
      osVersion: distribution,
      physicalCores: cpus?.every(([, core]) => core)
        ? new Set(cpus.map((row) => row.join("."))).size
        : undefined,
      execution: existsSync("/.dockerenv") ? "Docker" : undefined,
    };
  }
  if (process.platform === "win32") {
    const values = output(
      "powershell.exe",
      "-NoProfile",
      "-Command",
      "$p=Get-CimInstance Win32_Processor; $m=Get-CimInstance Win32_PhysicalMemory | Select-Object -First 1; [pscustomobject]@{physicalCores=($p.NumberOfCores|Measure-Object -Sum).Sum;memoryRateMTs=$m.ConfiguredClockSpeed;osVersion=[Environment]::OSVersion.Version.ToString()}|ConvertTo-Json -Compress",
    );
    if (values)
      return JSON.parse(values) as Pick<
        Environment,
        "physicalCores" | "memoryRateMTs" | "osVersion"
      >;
  }
  return {};
}

export function limits() {
  const started = new Date().toISOString();
  if (process.platform === "darwin") {
    const settings = output("pmset", "-g", "custom");
    const source = output("pmset", "-g", "batt").includes("AC Power") ? "AC" : "Battery";
    const mode = settings
      .split(source + " Power:")[1]
      ?.match(/(?:lowpower|power)mode\s+(\d+)/)?.[1];
    return {
      started,
      power:
        (source === "AC" ? "外接电源" : "电池") + (mode === undefined ? "" : " · 电源模式 " + mode),
    };
  }
  if (process.platform === "linux") {
    const [budget, period] = textFile("/sys/fs/cgroup/cpu.max")?.split(" ") ?? [];
    const memory = textFile("/sys/fs/cgroup/memory.max");
    return {
      started,
      cpuQuota: Number(budget) > 0 ? Number(budget) / Number(period) : undefined,
      cpuSet: textFile("/proc/self/status")?.match(/^Cpus_allowed_list:\s*(.*)$/m)?.[1],
      memoryLimitBytes: Number(memory) > 0 ? Number(memory) : undefined,
    };
  }
  return { started };
}

export type LocalMeta = ReturnType<typeof machine> & {
  hardware?: ReturnType<typeof hostProperties>;
  resources?: Partial<ReturnType<typeof limits>>;
  args?: string[];
  jvm?: string[];
  commit?: string;
  dirty?: boolean;
  java?: string;
  started?: string;
  snapshot?: string;
  scenario?: {
    pack?: string;
    seed?: string;
    flags?: string[];
    mode?: string;
    amplified?: boolean;
    sites?: boolean;
    config?: string;
  };
};
export type VMInfo = Pick<
  Environment,
  "java" | "javaArch" | "processors" | "gc" | "xmsMiB" | "xmxMiB"
>;
function heap(args: string[], flag: string) {
  const match = args
    .find((arg) => arg.startsWith(flag))
    ?.slice(flag.length)
    .match(/^(\d+)([mgk]?)$/i);
  if (match)
    return +match[1] * ({ m: 1, g: 1024, k: 1 / 1024 }[match[2].toLowerCase()] ?? 1 / 1048576);
}
export function snapshot(
  meta: LocalMeta,
  machineId: string,
  vm?: VMInfo,
  extra?: Partial<Environment>,
): Environment {
  const args = meta.args ?? meta.jvm ?? [];
  const java =
    meta.java?.match(/Runtime Environment ([^ (\n]+)/)?.[1].replace(/^Temurin-/, "Temurin ") ??
    meta.java?.split("\n")[0];
  const env: Environment = {
    machineId,
    cpu: meta.cpu,
    logicalProcessors: meta.cores,
    memoryBytes: meta.memory,
    collectorArch: meta.arch,
    os:
      ({ darwin: "macOS", win32: "Windows", linux: "Linux" } as Record<string, string>)[meta.os] ??
      meta.os,
    java,
    xmsMiB: heap(args, "-Xms"),
    xmxMiB: heap(args, "-Xmx"),
  };
  const hardware = meta.hardware as Partial<Environment> | undefined;
  const resources = meta.resources as Partial<Environment> | undefined;
  const fields = [
    "physicalCores",
    "clusters",
    "osVersion",
    "hostArch",
    "execution",
    "memoryRateMTs",
    "memoryType",
    "memoryChannels",
    "power",
    "cpuQuota",
    "cpuSet",
    "memoryLimitBytes",
    "guestArch",
    "guestOS",
    "vcpus",
    "gpu",
    "driver",
    "backend",
    "gpuMemory",
    "storage",
    "note",
    "cpuId",
    "gpuId",
  ] as const;
  const manualFields: string[] = [];
  for (const key of fields) {
    const value = hardware?.[key] ?? resources?.[key] ?? extra?.[key];
    if (value === undefined) continue;
    Object.assign(env, { [key]: value });
    if (
      hardware?.[key] === undefined &&
      resources?.[key] === undefined &&
      key !== "cpuId" &&
      key !== "gpuId"
    )
      manualFields.push(key);
  }
  if (manualFields.length) env.manualFields = manualFields;
  if (vm)
    for (const key of ["java", "javaArch", "processors", "gc", "xmsMiB", "xmxMiB"] as const)
      if (vm[key] !== undefined) Object.assign(env, { [key]: vm[key] });
  return env;
}
