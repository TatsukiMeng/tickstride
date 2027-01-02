export type Evidence = Record<string, "hit" | "miss" | "untracked">;

export type WorldgenResult = {
  mode?: string;
  timing?: boolean;
  warmupNs?: number;
  warmupSurface?: boolean;
  measuredSurface?: boolean;
  experiments?: string[];
  evidence?: Evidence;
  aquifer?: string;
  checkedAir?: number;
  amplified?: boolean;
  sites?: boolean;
  seed: number | string;
  readyNs: number[];
  batchNs: number[];
  differences: Record<string, number>;
  mods: Record<string, string>;
};

export function observed(evidence: Evidence, state: Evidence[string]) {
  return Object.keys(evidence).filter((k) => evidence[k] === state);
}

export function describeEvidence(evidence?: Evidence) {
  if (!evidence) return "";
  const labels = { hit: "命中", miss: "未命中", untracked: "未采集" };
  return (["hit", "miss", "untracked"] as const)
    .map((state) => {
      const keys = observed(evidence, state);
      return keys.length ? labels[state] + " " + keys.join("、") : "";
    })
    .filter(Boolean)
    .join("，");
}

export function worldgenReport(
  run: WorldgenResult,
  metrics: string,
  compare: boolean,
  verify?: "noise" | "surface" | "carvers",
) {
  const total = (values: number[]) => (values.reduce((a, b) => a + b, 0) / 1e9).toFixed(3);
  const rows = [
    "# 世界生成调度实验",
    "",
    `调度模式 ${run.mode ?? "forge"}，${run.amplified ? "放大世界，" : ""}种子 ${run.seed}${run.sites ? "，定点区域" : ""}。目标区可 Tick 合计 ${total(run.readyNs)} s，含外围 FULL 合计 ${total(run.batchNs)} s。`,
    "",
    "| 批次 | 目标区可 Tick (s) | 含外围 FULL (s) |",
    "| --- | ---: | ---: |",
    ...run.batchNs.map(
      (n, i) => `| ${i + 1} | ${(run.readyNs[i] / 1e9).toFixed(3)} | ${(n / 1e9).toFixed(3)} |`,
    ),
  ];
  if (run.warmupNs !== undefined) {
    const surface =
      run.warmupSurface || run.measuredSurface
        ? "，地表并行命中（预热 / 测量）" +
          (run.warmupSurface ? "是" : "否") +
          " / " +
          (run.measuredSurface ? "是" : "否")
        : "";
    rows.push(
      "",
      (run.timing ? "纯计时" : "诊断") +
        "，首批预热 " +
        total([run.warmupNs]) +
        " s" +
        surface +
        "。",
    );
  }
  if (run.experiments?.length) rows.push("", "实验项 " + run.experiments.join("，") + "。");
  const evidence = describeEvidence(run.evidence);
  if (evidence) rows.push("", "四批测量中" + evidence + "。");
  if (run.aquifer === "check") rows.push("", `已逐点核对含水层空气判定 ${run.checkedAir} 次。`);
  if (run.aquifer === "air" && !run.evidence) rows.push("", "已启用含水层高空短路。");
  if (compare) {
    const states = Object.entries(run.differences).filter(([k]) => k.startsWith("block:"));
    const changes = states.reduce((sum, [, n]) => sum + n, 0);
    rows.push("", `最终方块状态有 ${changes} 处差异。各字段存在差异的区块数如下。`, "");
    for (const field of [
      ...(verify === "noise" ? ["noise", "noiseHeights", "noisePost"] : []),
      ...(verify ? ["surface"] : []),
      ...(verify === "noise" || verify === "carvers" ? ["carvers"] : []),
      "blocks",
      "biomes",
      "Heightmaps",
      "structures",
      "block_entities",
    ]) {
      rows.push(`- ${field} ${run.differences[field] ?? 0}`);
    }
    if (changes)
      rows.push(
        "",
        "差异最多的五种方块状态变化",
        "",
        ...states
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([k, n]) => "- `" + k.slice(6) + "` " + n),
      );
  }
  if (metrics) rows.push("", metrics);
  rows.push(
    "",
    "## 加载版本",
    "",
    ...Object.entries(run.mods).map(([id, version]) => "- " + id + " " + version),
  );
  return rows.join("\n");
}
