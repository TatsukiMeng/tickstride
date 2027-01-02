import {
  articlePath,
  resolveArticle,
  type Target,
  componentPath,
  packPath,
} from "@/shared/model/content";
import { articles, directory } from "@/shared/model/catalog";
import worldgen from "@content/worldgen.json";

export function localResults(input: string, target: Target) {
  if (!input) return [];
  const key = input;
  const exact = articles.filter(
    (a) =>
      resolveArticle(a, target) &&
      [a.key, a.title, ...a.aliases].filter(Boolean).some((s) => s?.toLowerCase() === key),
  );
  const results = exact.map((a) => ({
    title: a.title,
    url: articlePath(target, a.slug),
    kind: a.id ? "配置参考" : "使用指南",
  }));
  for (const s of directory)
    if (
      s.pack &&
      s.game === target.game &&
      s.loader === target.loader &&
      s.pack.title.includes(key) &&
      !results.some((r) => r.url === packPath(s.pack!))
    )
      results.push({
        title: s.pack.title + " " + s.pack.version,
        url: packPath(s.pack),
        kind: "整合包",
      });
  for (const c of worldgen.components)
    if (c.title.includes(key))
      results.push({ title: c.title, url: componentPath(c.id), kind: "性能实测" });
  return results;
}
