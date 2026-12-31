export type Samples = {
  durationNs: number[];
  startNs: number[];
  lastTick: number;
  initialGameTime: number;
  mods: Record<string, string>;
};
function distribution(ns: number[]) {
  const sorted = ns.toSorted((a, b) => a - b);
  const percentile = (p: number) => sorted[Math.ceil((sorted.length * p) / 100) - 1] / 1e6;
  return {
    mean: ns.reduce((sum, x) => sum + x, 0) / ns.length / 1e6,
    p50: percentile(50),
    p95: percentile(95),
    p99: percentile(99),
    max: percentile(100),
  };
}
export function measure(data: Samples, ticks: number, warmup: number) {
  const { durationNs, startNs, lastTick } = data;
  if (durationNs.length !== ticks || startNs.length !== ticks || lastTick !== warmup + ticks)
    throw Error("Tick 采样窗口不完整");
  const intervals = startNs.slice(1).map((n, i) => n - startNs[i]);
  return {
    ticks,
    mspt: distribution(durationNs),
    interval: distribution(intervals),
    over50: durationNs.filter((n) => n > 50000000).length,
  };
}
export type Result = ReturnType<typeof measure> & {
  round: number;
  group: "baseline" | "candidate";
};
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const fmt = (n: number) => n.toFixed(3);
function range(values: number[]) {
  return (
    fmt(average(values)) + " [" + fmt(Math.min(...values)) + ", " + fmt(Math.max(...values)) + "]"
  );
}
export function summary(results: Result[], warmup: number) {
  const baseline = results.filter((r) => r.group === "baseline");
  const candidate = results.filter((r) => r.group === "candidate");
  const rows = [
    "# 纯 Forge 空服对照",
    "",
    `共 ${baseline.length} 轮。每次预热 ${warmup} Tick，记录 ${results[0].ticks} 次耗时和 ${results[0].ticks - 1} 个启动间隔。`,
    "",
    "各组显示每轮指标的均值和 [最小值, 最大值]。分位数逐轮计算。差值为候选减基线，单位为毫秒，慢 Tick 按次数统计。",
    "",
    "| 指标 | 基线 | 候选 | 平均差值 |",
    "| --- | ---: | ---: | ---: |",
  ];
  function add(label: string, read: (r: Result) => number) {
    const a = baseline.map(read),
      b = candidate.map(read);
    rows.push(`| ${label} | ${range(a)} | ${range(b)} | ${fmt(average(b) - average(a))} |`);
  }
  for (const [field, name] of [
    ["mspt", "Tick 耗时"],
    ["interval", "启动间隔"],
  ] as const) {
    for (const [key, label] of [
      ["mean", "均值"],
      ["p50", "P50"],
      ["p95", "P95"],
      ["p99", "P99"],
      ["max", "最大值"],
    ] as const) {
      add(name + " " + label, (r) => r[field][key]);
    }
  }
  add("超过 50 ms", (r) => r.over50);
  rows.push(
    "",
    "## 实际执行顺序",
    "",
    "| 轮次 | 组别 | 平均 MSPT | P99 | 超过 50 ms | 平均启动间隔 |",
    "| --- | --- | ---: | ---: | ---: | ---: |",
  );
  for (const r of results)
    rows.push(
      `| ${r.round} | ${r.group === "baseline" ? "基线" : "候选"} | ${fmt(r.mspt.mean)} | ${fmt(r.mspt.p99)} | ${r.over50} | ${fmt(r.interval.mean)} |`,
    );
  rows.push(
    "",
    "负载为零玩家空服。启动间隔包含等待，不能用它替代游戏内部耗时。各次实际加载的模组见对应目录的 ticks.json。",
    "",
  );
  return rows.join("\n");
}
