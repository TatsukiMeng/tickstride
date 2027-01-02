import type { Summary } from "./model";
import { sampleLabel } from "./stats";
import { amount, percent, workload } from "./metrics";

export function benchmarkTable(set: Summary, link?: (id: string) => string) {
  return [
    `| 原有优化模组 | ${set.comparison[0]} | ${set.comparison[1]} | 耗时变化 | 加装后更快 |`,
    "| --- | ---: | ---: | ---: | --- |",
    ...set.rows.map((row) => {
      const m = row.readings[0];
      const label = link ? `[${row.label}](${link(row.id)})` : row.label;
      return `| ${label} | ${amount(m.before, m.unit)} | ${amount(m.after, m.unit)} | ${percent(m.percent)} | ${m.lowerCount === undefined ? sampleLabel(row) : m.lowerCount + " / " + row.count + " 轮"} |`;
    }),
  ].join("\n");
}

export function section(source: string, tag: string, content: string) {
  const start = "<!-- " + tag + " -->",
    end = "<!-- /" + tag + " -->";
  const i = source.indexOf(start),
    j = source.indexOf(end);
  if (i === -1 || j < i) throw Error("缺少文档标记 " + tag);
  return source.slice(0, i + start.length) + "\n" + content.trim() + "\n" + source.slice(j);
}

export function renderHome(sets: Summary[], origin: string) {
  const first = sets[0];
  const target = first.environments[first.rows[0].environmentId];
  const info = [target.cpu, target.memoryBytes ? target.memoryBytes / 2 ** 30 + " GiB" : null]
    .filter(Boolean)
    .join(" · ");
  const body = sets.map((s) => {
    const addr = (id: string) =>
      origin ? `${origin}/bench/${s.module}/runs/${s.id}/?row=${id}` : s.source;
    if (!s.pack) return benchmarkTable(s, addr);
    const r = s.rows[0],
      m = r.readings[0];
    return `[${r.label}](${addr(r.id)}) · Forge ${s.loaderVersion} · ${sampleLabel(r)}${m.lowerCount === undefined ? "" : "，其中 " + m.lowerCount + " 轮更快"}　原包 ${amount(m.before, m.unit)}，加装 Tickstride 后 ${amount(m.after, m.unit)}（${percent(m.percent)}）。`;
  });
  const total = workload(first);
  return [
    `## ${total.total} 个新区块的生成耗时`,
    `Minecraft ${first.game} · Forge ${first.loaderVersion} · Tickstride ${first.rows[0].artifact} · ${info}`,
    `空服每轮按顺序生成 ${first.input.areas!.length} 个区域，每区 ${total.perArea} 个区块。加装前后各启动 ${first.rows[0].count} 次服务端，表中为每轮总耗时的平均值。`,
    first.selection ?? "",
    ...body,
    `[按模组查找](${origin ? origin + "/bench/worldgen/" : first.source}) · [服务端安装说明](${origin ? origin + "/docs/" : "#独立服务端优化"})`,
  ].join("\n\n");
}
