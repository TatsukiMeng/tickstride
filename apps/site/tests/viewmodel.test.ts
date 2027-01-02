import { expect, test } from "bun:test";
import { join } from "node:path";
import type { Detail, Summary } from "../../../tools/results/model";
import { directory } from "../../../tools/results/catalog";
import {
  filterFrom,
  filterOptions,
  filterParams,
  toggleItem,
} from "../src/features/bench/model/filters";
import {
  matchingSets,
  pinRank,
  pinRows,
  selectedSort,
} from "../src/features/bench/model/combinations";
import { differences, specifications } from "../src/features/bench/model/environment";
import { scenarioGroups } from "../src/features/bench/model/scenarios";
import { areaRounds, stageRounds } from "../src/features/bench/model/rounds";
import {
  areaContext,
  areaContrast,
  stageReadings,
  areaReadings,
} from "../src/features/bench/model/stages";
import { runViewModel } from "../src/features/bench/viewmodel/use-run";
import { roundDifferences, roundViewModel } from "../src/features/bench/viewmodel/record";
import { switchDocument } from "../src/features/navigation/model/navigation";
import {
  choices,
  components,
  covers,
  localReadings,
} from "../src/features/worldgen/model/components";
import { searchMods } from "../src/features/packs/model/packs";
import { destination } from "../src/shared/model/url";
import targets from "../content/targets.json";
import home from "../content/home.json";

const generated = join(import.meta.dir, "../.generated");
const [forge, pack]: Summary[] = await Bun.file(join(generated, "home.json")).json();
const query: Summary = await Bun.file(join(generated, "sets", home.queries + ".json")).json();
const read = (url: string) => Bun.file(join(generated, "public", url)).json();
const c2me = forge.rows.find((r) => r.id === "mf-fc-c2me")!;
const detail: Detail = await read(c2me.detailUrl);
const sets = [forge, pack, query];

test("筛选草稿单独计数，取消保留原条件，应用后能从链接还原", () => {
  const initial = filterFrom({ mods: "ModernFix", match: "contains" });
  const draft = { ...initial, mods: toggleItem(initial.mods, "C2ME Forge") };
  const { entries } = matchingSets([forge, pack], initial);
  expect(initial.mods).toEqual(["ModernFix"]);
  const options = filterOptions(entries, draft);
  expect(options.count).toBe(1);
  expect(options.mods.find((m) => m.name === "ChunkOpt")?.count).toBe(0);
  expect(filterFrom(filterParams(draft))).toEqual(draft);
  const invalid = filterFrom({ mods: "unknown" });
  const stale = filterOptions(entries, invalid);
  expect(stale.count).toBe(0);
  expect(stale.mods.find((m) => m.name === "unknown")?.checked).toBeTrue();
});

test("固定两行保留最后两次选择，失效的排序与场景恢复可用项", () => {
  const pins = pinRows(pinRows(["a"], "b"), "c");
  expect(pins).toEqual(["b", "c"]);
  expect(["c", "a", "b"].sort((a, b) => pinRank(pins, a) - pinRank(pins, b))).toEqual([
    "b",
    "c",
    "a",
  ]);
  expect(pinRows(pins, "b")).toEqual(["c"]);
  expect(selectedSort("removed")).toBe("");
  expect(selectedSort("-time")).toBe("-time");
  const page = scenarioGroups([query, pack, forge], targets[0], "missing");
  expect(page.active).toBe(forge.scenario);
  expect(page.groups).toEqual([forge, pack]);
});

test("失效的组合保留筛选条件，离开明细时清除区域和硬件对比", () => {
  const stale = runViewModel(forge, {
    row: "missing",
    mods: "ModernFix",
    metric: "ready",
    env: 1,
    compare: pack.id,
    batch: 2,
  });
  expect(stale.missing).toBe(true);
  expect(destination(stale.back).search).toEqual({ mods: "ModernFix", metric: "ready" });
  expect(runViewModel(pack, {}).row?.id).toBe(pack.rows[0].id);
  expect(runViewModel(query, {}).crumbs[1][1]).toContain("scene=queries");
  const next = switchDocument(
    "/docs/1.20.1/forge/b5be468/config/worldgen/blocks/",
    targets[0],
    targets[2],
  );
  expect(next).toBe("/docs/1.20.1/forge/7632472/config/worldgen/blocks/");
  expect(switchDocument("/bench/", targets[0], targets[2])).toBeUndefined();
});

test("整批和选区读取纯计时，阶段明细读取独立录制进程", () => {
  const m = c2me.readings[0];
  const areas = areaReadings({ set: forge, detail, metric: m });
  const rounds = areaRounds(detail, m, 2);
  const totals = roundViewModel(forge, detail, m);
  expect(areas[2].number).toBe(3);
  for (const [index, run] of detail.row.candidate.runs.entries()) {
    expect(rounds[index].after).toBe(run.batchNs![2] / 1e9);
    expect(totals.values[index].after).toBe(run.batchNs!.reduce((a, b) => a + b) / 1e9);
  }
  const changes = roundDifferences(detail, m);
  expect(changes).toHaveLength(totals.values.length);
  for (const [i, value] of totals.values.entries()) {
    const diff = value.after - value.before!;
    expect(changes[i].delta).toBe(
      (diff < 0 ? "−" : diff > 0 ? "+" : "") + Math.abs(diff).toFixed(3) + " 秒",
    );
  }
  const stages = stageReadings(detail, "p95Ns");
  expect(stages.rows).toHaveLength(11);
  const noise = stages.rows.find((s) => s.id === "noise")!;
  const recorded = stageRounds(detail, noise.key, noise.reading);
  expect(recorded.map((r) => r.after)).toEqual(
    detail.row.recording!.candidate.runs.map((r) => r.stages![noise.key].p95Ns / 1e6),
  );
  expect(stageReadings(detail, "unknown").choice?.id).toBe("coveredNs");
});

test("组件关联按实际负载分组，实验示意页不引用正式包成绩", () => {
  const catalog = directory(sets);
  const keys = new Set<string>();
  for (const item of components) {
    const ids = catalog.filter((s) => covers(item, s)).map((s) => s.id);
    const { options, scenarios } = choices(
      sets.filter((s) => ids.includes(s.id)),
      item,
      targets[0],
    );
    if (item.experimental) {
      expect(options).toHaveLength(0);
      expect(scenarios).toHaveLength(0);
      continue;
    }
    const { values, m } = localReadings(options[0].row, item, "removed");
    expect(values.map((r) => r.id)).toEqual(item.queries!);
    expect(m).toBe(values[0]);
    expect(scenarios).toHaveLength(2);
    for (const value of values) keys.add(value.id);
  }
  expect(keys.size).toBe(query.rows[0].readings.length);
});

test("对比保留各自堆配置、生成线程和模组版本", async () => {
  const one = await read(forge.environments[c2me.environmentId].url);
  const row = pack.rows[0];
  const two = await read(pack.environments[row.environmentId].url);
  const fields = specifications(forge, one.environment, detail);
  const other = specifications(pack, two.environment, await read(row.detailUrl));
  const result = differences(fields, other);
  expect(result.find((d) => d.key === "堆内存设置")?.different).toBeTrue();
  expect(result.find((d) => d.key === "处理器")?.different).toBeFalse();
  expect(fields.get("世界生成")).toContain("5 个工作线程");
  expect(
    searchMods(
      [
        ["alexscaves", "2.0.1"],
        ["forge", "47.4.0"],
      ],
      " AlexSCAVES ",
    ),
  ).toEqual([["alexscaves", "2.0.1"]]);
});

test("区域对照按原包查询量选两端，切换计时终点保留相同地区", async () => {
  const row = pack.rows[0];
  const data: Detail = await read(row.detailUrl);
  const [a, b] = row.readings.map((metric) => areaContrast({ set: pack, detail: data, metric })!);
  expect(a[0].label).toBe(b[0].label);
  expect(a[1].label).toBe(b[1].label);
  expect(a[0].reading.id).not.toBe(b[0].reading.id);
  const series = data.row.recording!;
  const groups = series.baseline!.runs.map((r) => r.structureQueries!.map((v) => v.columns));
  const counts = groups[0].map((_, i) => groups.reduce((sum, g) => sum + g[i], 0) / groups.length);
  expect(Number(a[0].count.replaceAll(",", ""))).toBeCloseTo(Math.max(...counts), 1);
  expect(Number(a[1].count.replaceAll(",", ""))).toBeCloseTo(Math.min(...counts), 1);
  expect(areaContext(data, 1)!.note).toContain("69 个 4×4 水平单元");
  const missing = structuredClone(data);
  delete missing.row.recording!.baseline!.runs[0].structureQueries![1].columnCells;
  expect(areaContext(missing, 1)!.note).not.toContain("4×4");
  const placed = areaContext(data, 0)!;
  expect(placed.placements?.before).toBe(
    series.baseline!.runs.reduce((n, r) => n + r.structurePlacements![0].count, 0) /
      series.baseline!.runs.length,
  );
  expect(placed.measurements.at(-1)?.id).toBe("structurePlacement");
  expect(a[0].start.before).toBeDefined();
  expect(a[1].placement?.after).toBeDefined();
  expect(areaContext(data, 0)?.measurements.map((m) => m.id)).toContain(
    "minecraft:structure_starts",
  );
  expect(areaContrast({ set: forge, detail, metric: c2me.readings[0] })).toBeUndefined();
});
