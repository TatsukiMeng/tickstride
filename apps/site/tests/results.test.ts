import { test, expect } from "bun:test";
import { resolve } from "node:path";
import { benchmarkTable, renderHome, section } from "../../../tools/results/readme";
import { csv, runsCsv, selected } from "../../../tools/results/catalog";
import {
  amount,
  compare,
  percent,
  readings,
  details,
  sampleValue,
} from "../../../tools/results/metrics";
import type { Dataset, Summary } from "../../../tools/results/model";
import {
  accepts,
  attributes,
  filterFrom,
  filterParams,
  toggleItem,
} from "../src/features/bench/model/filters";
import { axisMax, reference, tableReading } from "../src/features/bench/model/measure";
import {
  optionValue,
  normalizeKey,
  resolveArticle,
  type Article,
} from "../src/shared/model/content";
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
  const before =
    input.baseline!.runs.flatMap((run) => run.batchNs!).reduce((a, b) => a + b) / 3 / 1e9;
  const after =
    input.candidate.runs.flatMap((run) => run.batchNs!).reduce((a, b) => a + b) / 3 / 1e9;
  expect(value.before).toBe(before);
  expect(value.after).toBe(after);
  const table = benchmarkTable(set);
  expect(table).toContain(percent((after / before - 1) * 100));
  expect(table).toContain(value.lowerCount + " / 3 轮");
  expect(csv(set)).toContain("算术平均");
  expect(csv(set)).toContain(String(value.percent));
  const runs = runsCsv(source, input);
  for (const run of input.candidate.runs) {
    expect(runs).toContain('"batchNs",3,100,"ns",' + run.batchNs![2]);
    expect(runs).toContain(run.started!);
  }
  expect(runs).toContain('"纯计时"');
  expect(runs).toContain('"阶段录制"');
  expect(runs).toContain('"minecraft:noise","p95Ns"');
  const rows = runs.split("\r\n");
  expect(rows.filter((r) => r.includes('"纯计时"') && r.includes("p95Ns"))).toEqual([]);
  expect(rows.filter((r) => r.includes('"阶段录制"') && r.includes("batchNs"))).toEqual([]);
  expect(
    input.candidate.runs.map((run) => sampleValue(run, value)!).reduce((a, b) => a + b) / 3,
  ).toBeCloseTo(after, 10);
  const md = await Bun.file(resolve(root, "README.md")).text();
  expect(md).toContain(renderHome(picks, home.url));
  expect(renderHome(picks, "https://example.org/prefix")).toContain(
    "/prefix/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc-c2me",
  );
  expect(section("a<!-- x -->old<!-- /x -->b", "x", "new")).toBe("a<!-- x -->\nnew\n<!-- /x -->b");
  expect(() => selected(picks, [{ set: set.id, rows: ["missing"] }])).toThrow("missing");
  expect(selected(picks, home.featured)).toEqual(picks);
});
test("每轮分区覆盖时间能核对到阶段，结构放置属于同区的装饰阶段", async () => {
  const packData = await load<Dataset>(
    "scenarios/worldgen/results/sites/closing-song-168-sites.json",
  );
  for (const set of [source, packData]) {
    for (const row of set.rows) {
      const series = row.recording!;
      for (const run of [...series.baseline!.runs, ...series.candidate.runs]) {
        const areas = Object.entries(run.areaCoveredNs!);
        expect(areas).toHaveLength(11);
        for (const [stage, values] of areas) {
          expect(values).toHaveLength(set.input.areas!.length);
          expect(values.reduce((a, b) => a + b, 0)).toBe(run.stages![stage].coveredNs!);
        }
        if (!set.pack) continue;
        expect(run.structurePlacements).toHaveLength(set.input.areas!.length);
        for (const [index, item] of run.structurePlacements!.entries())
          expect(item.coveredNs).toBeLessThanOrEqual(
            run.areaCoveredNs!["minecraft:features"][index],
          );
      }
    }
  }
  const csv = runsCsv(packData, packData.rows[0]);
  expect(csv).toContain('"结构放置","coveredNs"');
  expect(csv).toContain('"选址查询","distinctColumns"');
  expect(csv).toContain('"选址查询","columnCells",2,,"个单元",69');
  const regions = await Bun.file(resolve(root, "scenarios/worldgen/queries.md")).text();
  expect(regions).toContain("| 10065, 9993 | 地下密室 | 348 | 717 | 339 | 69 |");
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
test("局部查询按进程取平均值，逐轮保留每个批次和实际采样点数", async () => {
  const group = await load<Dataset>(
    "scenarios/worldgen/results/queries/forge-queries-b5be468.json",
  );
  const row = group.rows[0];
  const columns = readings(group, row).find((v) => v.id === "adjacent")!;
  const batches = row.candidate.runs.map((run) => run.samples!["相邻方块列"].ns);
  expect(columns.after).toBeCloseTo(batches.flat().reduce((a, b) => a + b) / 9 / 1e6, 8);
  expect(runsCsv(group, row)).toContain('"range",1,35152,"ns"');
  expect(runsCsv(group, row)).toContain('"adjacent",3,256,"ns"');
  expect(sampleValue(row.candidate.runs[0], columns)).toBe(
    batches[0].reduce((a, b) => a + b) / 3 / 1e6,
  );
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
  const stage = details(
    source,
    source.rows.find((row) => row.id === "mf-fc-c2me")!,
  ).stages.find((s) => s.id === "后台填充排队")!.metrics[0];
  const raw = { ...stage, before: 0.00025, after: 0.000291 };
  const scaled = tableReading(raw);
  expect(scaled.unit).toBe("纳秒");
  expect(amount(scaled.before, scaled.unit)).toBe("250 纳秒");
  expect([scaled.before, scaled.after]).toEqual([250, 291]);
  expect(scaled.percent).toBe(raw.percent);
  expect(tableReading({ ...raw, after: 0.001 }).unit).toBe("微秒");
});
