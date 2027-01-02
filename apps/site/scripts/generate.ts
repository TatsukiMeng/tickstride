import { illustrations } from "./art";
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { createSearchAPI, type Index } from "fumadocs-core/search/server";
import { buildCatalog, directory, selected } from "../../../tools/results/catalog";
import { section, renderHome } from "../../../tools/results/readme";
import { componentTable, queryReport, sitesReport, regionReport } from "./worldgen";
import type { Summary, Detail } from "../../../tools/results/model";
import {
  articlePath,
  componentPath,
  optionValue,
  packPath,
  resolveArticle,
  runPath,
  targetId,
  type Article,
} from "../src/shared/model/content";
import targets from "../content/targets.json";
import home from "../content/home.json";
import worldgen from "../content/worldgen.json";

const site = resolve(import.meta.dir, "..");
const root = resolve(site, "../..");
const output = join(site, ".generated");
const docs = join(site, "content/docs");
const json = (name: string, data: unknown) =>
  Bun.write(join(output, name + ".json"), JSON.stringify(data));
function loadPages(sets: Summary[]) {
  const pages = [];
  for (const path of new Bun.Glob("**/*.{md,mdx}").scanSync({ cwd: docs })) {
    const [, frontmatter, ...parts] = readFileSync(join(docs, path), "utf8").split(/^---[ \t]*$/m);
    const body = parts.join("---");
    const page = Bun.YAML.parse(frontmatter) as Article;
    const refs: { set: string; rows: string[] }[] = [];
    const slug = path.replace(/\.mdx?$/, "");
    for (const m of body.matchAll(/<BenchResult\s+([^>]+)>/g)) {
      const set = m[1].match(/\bset=["']([^"']+)["']/)?.[1];
      const row = m[1].match(/\brow=["']([^"']+)["']/)?.[1];
      const owner = sets.find((s) => s.id === set);
      if (!set || !row || !owner?.rows.some((r) => r.id === row))
        throw Error(path + " 缺少实测 " + set + "/" + row);
      refs.push({ set, rows: [row] });
    }
    for (const target of targets)
      if (resolveArticle(page, target)) {
        for (const m of body.matchAll(/<ConfigExample\s+option=["']([^"']+)["']/g)) {
          if (!target.options.includes(m[1]))
            throw Error(path + " 在 " + target.build + " 找不到配置 " + m[1]);
        }
      }
    pages.push({ page: { ...page, path, slug }, body, refs });
  }
  return pages.sort(
    (a, b) => a.page.order - b.page.order || a.page.path.localeCompare(b.page.path),
  );
}
type Pages = ReturnType<typeof loadPages>;
async function generateSearch(pages: Pages, sets: Summary[]) {
  for (const t of targets) {
    const indexes: Index[] = [];
    for (const { page, body } of pages) {
      const p = resolveArticle(page, t);
      if (p)
        indexes.push({
          title: p.title,
          url: articlePath(t, p.slug),
          breadcrumbs: [p.id ? "配置参考" : "使用指南"],
          keywords: [...p.aliases, p.key].filter(Boolean).join(" "),
          content: body.replace(/<[^>]+>/g, ""),
        });
    }
    for (const c of worldgen.components)
      indexes.push({
        title: c.title,
        url: componentPath(c.id),
        breadcrumbs: ["性能实测", "世界生成"],
        content: c.summary,
      });
    for (const set of sets.filter((s) => s.loader === t.loader && s.game === t.game)) {
      if (set.pack)
        indexes.push({
          title: set.pack.title + " " + set.pack.version,
          url: packPath(set.pack),
          breadcrumbs: ["整合包"],
          content: set.title,
        });
      for (const row of set.rows)
        indexes.push({
          title: row.label + " · " + set.title,
          url: runPath(set) + "?row=" + row.id,
          breadcrumbs: ["性能实测"],
          content: [set.title, ...row.optimizers, row.notes].join(" "),
        });
    }
    for (const set of sets.filter((s) => s.loader === t.loader && s.game === t.game))
      for (const issue of set.failures ?? []) {
        indexes.push({
          title: issue.label + " · 未完成",
          url: runPath(set) + "?mods=" + encodeURIComponent(issue.optimizers.join(",")),
          breadcrumbs: ["性能实测"],
          content: issue.trigger + " " + issue.resolution,
        });
      }
    const response = await createSearchAPI("simple", { indexes }).staticGET();
    await Bun.write(join(output, "public/search", targetId(t) + ".json"), response);
  }
}

function syncReadme(sets: Summary[], queries: Summary, pages: Article[], write: boolean) {
  const file = join(root, "README.md");
  const original = readFileSync(file, "utf8");
  const origin = home.url;
  let next = section(original, "site:bench", renderHome(sets, origin));
  next = section(next, "site:components", componentTable(queries, origin));
  const entries = pages
    .filter((p) => p.id)
    .map((p) => resolveArticle(p, targets[0]))
    .filter((p) => !!p);
  const table = [
    "| 组件 | 作用 | 关闭参数 |",
    "| --- | --- | --- |",
    ...entries.map((page) => {
      const href = origin ? origin + articlePath(targets[0], page.slug) : page.reference;
      return (
        "| [" +
        page.title +
        "](" +
        href +
        ") | " +
        page.description +
        " | " +
        String.fromCharCode(96) +
        optionValue(page, false) +
        String.fromCharCode(96) +
        " |"
      );
    }),
  ].join("\n");
  next = section(next, "site:config", table);
  const report = join(root, sets[0].source);
  const text = readFileSync(report, "utf8");
  const detail = (url: string): Detail =>
    JSON.parse(readFileSync(join(output, "public", url), "utf8"));
  const [regional] = selected(sets, [{ set: home.regions.set, rows: [home.regions.row] }]);
  const regions = { set: regional, detail: detail(regional.rows[0].detailUrl) };
  const local = join(root, queries.source.split("#")[0]);
  const queryText = readFileSync(local, "utf8");
  for (const [name, before, after] of [
    [file, original, next],
    [report, text, sitesReport(text, sets, detail, regions)],
    [
      local,
      queryText,
      regionReport(queryReport(queryText, queries, detail(queries.rows[0].detailUrl)), regions),
    ],
  ]) {
    if (before === after) continue;
    if (!write) throw Error(name + " 与实测不同，请执行 ./dev site readme");
    writeFileSync(name, after);
  }
}
export async function generate(mode: string) {
  if (mode === "build" || mode === "check") rmSync(output, { force: true, recursive: true });
  const sets = await buildCatalog(root, output);
  const picks = selected(sets, home.featured);
  const local = sets.find((s) => s.id === home.queries);
  if (!local) throw Error("首页缺少组件测试 " + home.queries);
  const pages = loadPages(sets);
  const used = new Map<string, Set<string>>();
  for (const { set, rows } of pages.flatMap((p) => p.refs)) {
    const ids = used.get(set) ?? new Set<string>();
    for (const id of rows) ids.add(id);
    used.set(set, ids);
  }
  const examples = selected(
    sets,
    Array.from(used, ([set, ids]) => ({ set, rows: [...ids] })),
  );
  const articles = pages.map(({ page }) => page);
  for (const t of targets)
    for (const option of t.options)
      if (!articles.some((p) => p.id === option)) throw Error(t.build + " 缺少配置说明 " + option);
  for (const set of sets)
    if (!existsSync(join(root, set.source.split("#")[0])))
      throw Error(set.id + " 的实验来源不存在 " + set.source);
  for (const page of articles) {
    if (page.component && !worldgen.components.some((c) => c.id === page.component))
      throw Error(page.path + " 缺少组件 " + page.component);
    if (page.reference && !existsSync(join(root, page.reference.split("#")[0])))
      throw Error(page.path + " 的参考资料不存在 " + page.reference);
  }
  for (const c of worldgen.components)
    if (!existsSync(join(root, c.reference))) throw Error(c.reference + " 不存在");
  if (mode === "readme" || mode === "check") syncReadme(picks, local, articles, mode === "readme");
  if (mode === "readme") return;
  for (const [key, value] of Object.entries(illustrations()))
    await Bun.write(join(output, "public/art", key + ".svg"), value);
  const paths = [
    "/",
    "/docs/",
    "/config/",
    "/bench/",
    "/packs/",
    ...targets.flatMap((t) => articles.map((page) => articlePath(t, page.slug))),
    ...new Set(sets.map((s) => "/bench/" + s.module + "/")),
    ...sets.map(runPath),
    ...new Set(sets.flatMap((s) => (s.pack ? [packPath(s.pack)] : []))),
    ...worldgen.components.map((c) => componentPath(c.id)),
  ];
  await Promise.all([
    json("pages", paths),
    json("articles", articles),
    json("home", picks),
    json("queries", local),
    json("examples", examples),
    json("directory", directory(sets)),
    generateSearch(pages, sets),
  ]);
  console.log("官网内容", paths.length, "页，", sets.length, "份实测，", articles.length, "篇文档");
}

if (import.meta.main) await generate("dev");
