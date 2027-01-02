import { test, expect } from "bun:test";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { percent } from "../../../tools/results/metrics";
import type { Summary, Detail } from "../../../tools/results/model";

const site = resolve(import.meta.dir, "..");
const client = join(site, "dist/client");
const read = (path: string) => Bun.file(join(client, path));
const prefix = (process.env.SITE_BASE ?? "/").replace(/\/$/, "");
test("每个静态页面都能按目录访问，内部链接和资源沿用前缀", async () => {
  const paths: string[] = await Bun.file(join(site, ".generated/pages.json")).json();
  for (const path of paths) {
    const html = await read(path + "index.html").text();
    expect(html).toContain('lang="zh-CN"');
    expect(html).not.toContain("页面加载失败");
    for (const link of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      expect(link[1].startsWith(prefix + "/")).toBe(true);
      const file = link[1].slice(prefix.length);
      expect(
        existsSync(join(client, file, file.endsWith("/") ? "index.html" : "")),
        path + " 引用 " + file,
      ).toBe(true);
    }
  }
  const index = await read("index.html").text();
  const home: Summary[] = await Bun.file(join(site, ".generated/home.json")).json();
  for (const set of home)
    for (const row of set.rows) expect(index).toContain(percent(row.readings[0].percent));
  expect(index).toContain("平均");
  expect(index).toContain("组件实测");
  const queries: Summary = await Bun.file(join(site, ".generated/queries.json")).json();
  for (const m of queries.rows[0].readings) {
    expect(index).toContain(percent(m.percent));
    expect(index).toContain(m.before!.toFixed(1) + " → " + m.after.toFixed(1) + " 毫秒");
  }
  const diagram = await read("bench/worldgen/components/aquifer/index.html").text();
  expect(diagram).toContain("实验方案");
  expect(diagram).not.toContain("完整记录与下载");
  expect(index).not.toMatch(/<link[^>]+(?:distribution-|mod-list-|search-)/);
  const doc = await read("docs/1.20.1/forge/b5be468/config/worldgen/columns/index.html").text();
  expect(doc).toContain("-Dtickstride.worldgen.columns=false");
  const old = await read("docs/1.20.1/forge/7632472/config/worldgen/blocks/index.html").text();
  expect(old).toContain("这个版本没有方块读写开关");
  expect(old).not.toContain("-Dtickstride.worldgen.blocks=false");
});
test("组合、设备、型号资料与整合包清单可以单独取得", async () => {
  for (const path of new Bun.Glob("sets/*.json").scanSync({ cwd: join(site, ".generated") })) {
    const set: Summary = await Bun.file(join(site, ".generated", path)).json();
    expect(set.artifactType).toBe("mod");
    if (set.kind === "generation") expect(set.input.measurement).toBe("纯计时");
    for (const row of set.rows) {
      const detail: Detail = await read(row.detailUrl).json();
      expect(detail.row.id).toBe(row.id);
      expect(await read(row.runsUrl).exists()).toBe(true);
      const env = await read(set.environments[row.environmentId].url).json();
      for (const ref of env.references) expect(await read(ref.url).exists()).toBe(true);
      if (set.pack?.id === "closing-song") {
        expect(detail.row.mods).toEqual({});
        expect((await read(detail.modsUrl!).json()).alexscaves).toBeTruthy();
      }
      if (row.id === "mf-fc-c2me") {
        expect(detail.row.baseline?.runs[0].generationWorkers).toBe(5);
        expect(detail.row.candidate.runs[0].generationWorkers).toBe(5);
        expect(env.environment.logicalProcessors).toBe(10);
        expect(env.environment.xmxMiB).toBe(4096);
      }
    }
  }
});
test("静态产物只含公开内容和浏览器资源", async () => {
  for (const path of new Bun.Glob("**/*").scanSync({ cwd: client, onlyFiles: true })) {
    expect(path).not.toMatch(/(?:^server\/|\.(?:log|jar|jfr|nbt|map)$)/);
    if (/\.(?:json|csv|html|js)$/.test(path))
      expect(await read(path).text(), path).not.toMatch(
        /\/Users\/|\.local\/reports\/|\/home\/runner\/work\/|BEGIN PRIVATE KEY/,
      );
  }
});
