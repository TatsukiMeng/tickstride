import { test, expect } from "bun:test";
import { resolve } from "node:path";
import { benchmarkTable, renderHome, section } from "../../../tools/results/readme";
import { csv, runsCsv, selected } from "../../../tools/results/catalog";
import { amount, compare, percent, readings, details } from "../../../tools/results/metrics";
import type { Dataset, Summary } from "../../../tools/results/model";
import {
  accepts,
  attributes,
  filterFrom,
  filterParams,
  toggleItem,
} from "../src/features/bench/filters";
import { axisMax, reference, sampleValue, tableReading } from "../src/features/bench/measure";
import { optionValue, normalizeKey, resolveArticle, type Article } from "../src/lib/content";
import targets from "../content/targets.json";
import home from "../content/home.json";
const root = resolve(import.meta.dir, "../../..");
const load = async <T>(p: string): Promise<T> => Bun.file(resolve(root, p)).json();
const picks = await load<Summary[]>("apps/site/.generated/home.json");
const [set, pack] = picks;
const c2me = set.rows.find((r) => r.id === "mf-fc-c2me")!;
const source = await load<Dataset>("scenarios/worldgen/results/sites/forge-sites-b5be468.json");
test("首页、README、CSV 与同一份运行原值一致", async () => {
  const input = source.rows.find((r) => r.id === c2me.id)!;
  const value = readings(source, input)[0];
  expect(c2me.readings[0]).toEqual(value);
  expect(amount(value.before, value.unit)).toBe("6.955 秒");
  expect(amount(value.after, value.unit)).toBe("4.499 秒");
  expect(percent(value.percent)).toBe("−35.31%");
  const table = benchmarkTable(set);
  expect(table).toContain("+1.53%");
  expect(csv(set)).toContain(String(value.percent));
  const runs = runsCsv(source, input);
  expect(runs).toContain('"batchNs",3,100,"ns",1199911917');
  expect(runs).toContain('"minecraft:noise","p95Ns"');
  expect(sampleValue(input.candidate.runs[0], value)).toBe(value.after);
  const md = await Bun.file(resolve(root, "README.md")).text();
  expect(md).toContain(renderHome(picks, (process.env.SITE_URL ?? "").replace(/\/$/, "")));
  expect(renderHome(picks, "https://example.org/prefix")).toContain(
    "/prefix/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc-c2me",
  );
  expect(section("a<!-- x -->old<!-- /x -->b", "x", "new")).toBe("a<!-- x -->\nnew\n<!-- /x -->b");
  expect(() => selected(picks, [{ set: set.id, rows: ["missing"] }])).toThrow("missing");
  expect(selected(picks, home.featured)).toEqual(picks);
});
test("组合筛选区分完整清单、包含、分别查看和整合包", () => {
  const input = attributes(set, c2me);
  const f = filterFrom({ mods: "C2ME Forge" });
  expect(accepts(input, f)).toBe(false);
  expect(accepts(input, { ...f, match: "contains" })).toBe(true);
  const both = toggleItem(f.mods, "ChunkOpt");
  expect(accepts(input, { ...f, match: "contains", mods: both })).toBe(false);
  expect(accepts(input, { ...f, match: "any", mods: both })).toBe(true);
  expect(accepts(attributes(pack, pack.rows[0]), { ...f, mods: [], pack: "独立服务端" })).toBe(
    false,
  );
  expect(filterFrom(filterParams(f))).toEqual(f);
  const extra = reference(set, c2me.readings[0]);
  expect(extra.before).toBe(set.rows[0].readings[0].before);
  expect(extra.after).toBe(c2me.readings[0].after);
  expect(extra.percent).not.toBe(c2me.readings[0].percent);
});
test("缺测、零值与单侧报告不会显示虚假的改善", () => {
  const metric = c2me.readings[0];
  const measured = compare(metric, 0, 3);
  expect(measured.percent).toBeUndefined();
  expect(measured.difference).toBe(3);
  expect(amount(undefined, metric.unit)).toBe("未测");
  const missing = { ...source.rows[0], baseline: undefined };
  const single = readings(source, missing)[0];
  expect(single.before).toBeUndefined();
  expect(single.percent).toBeUndefined();
  expect(single.difference).toBeUndefined();
  for (const n of [0, 0.001, 1.2, 9.193, 22.373, 100, 2150.2])
    expect(axisMax(n)).toBeGreaterThanOrEqual(n);
});
test("局部查询按进程取中位数，逐轮保留每个批次和实际采样点数", async () => {
  const group = await load<Dataset>(
    "scenarios/worldgen/results/queries/forge-queries-8d69355.json",
  );
  const row = group.rows[0];
  const columns = readings(group, row).find((v) => v.id === "adjacent")!;
  expect(percent(columns.percent)).toBe("−91.86%");
  expect(runsCsv(group, row)).toContain('"range",1,35152,"ns"');
  expect(runsCsv(group, row)).toContain('"adjacent",3,256,"ns"');
  expect(sampleValue(row.candidate.runs[0], columns)).toBe(27.520834);
});
test("新旧构建从同一份配置生成参数和索引", async () => {
  const entries = await load<Article[]>("apps/site/.generated/articles.json");
  const columns = entries.find((p) => p.id === "worldgen.columns")!;
  expect(optionValue(columns, false)).toBe("-Dtickstride.worldgen.columns=false");
  expect(normalizeKey("  -Dtickstride.worldgen.columns=false  ")).toBe(columns.key!);
  const old = targets.find((t) => t.build === "7632472")!;
  expect(
    resolveArticle(
      entries.find((p) => p.id === "worldgen.blocks")!,
      old,
    ),
  ).toBeUndefined();
  expect(resolveArticle({ ...columns, builds: ["other"] }, old)).toBeUndefined();
  expect(resolveArticle({ ...columns, overrides: { [old.build]: { key: "old" } } }, old)?.key).toBe(
    "old",
  );
  const index = await Bun.file(
    resolve(root, "apps/site/.generated/public/search/1.20.1/forge/7632472.json"),
  ).text();
  expect(index).not.toContain("tickstride.worldgen.blocks");
  expect(index).toContain("tickstride.worldgen.columns");
});

test("两侧任务排队读数用相同单位，保留原始变化率", () => {
  const raw = details(
    source,
    source.rows.find((row) => row.id === "mf-fc-c2me")!,
  ).stages.find((s) => s.id === "后台填充排队")!.metrics[0];
  const scaled = tableReading(raw);
  expect(scaled.unit).toBe("纳秒");
  expect(amount(scaled.before, scaled.unit)).toBe("250 纳秒");
  expect([scaled.before, scaled.after]).toEqual([250, 291]);
  expect(scaled.percent).toBe(raw.percent);
  expect(tableReading({ ...raw, after: 0.001 }).unit).toBe("微秒");
});
