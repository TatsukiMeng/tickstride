import { articles, targets } from "@/shared/model/catalog";
import {
  articlePath,
  resolveArticle,
  optionValue,
  type Target,
  type Article,
  runPath,
} from "@/shared/model/content";
import examples from "@data/examples.json";
import type { Summary } from "@results/model";

export function optionExample(target: Target, option: string) {
  const config = resolveArticle(
    articles.find((a) => a.id === option)!,
    target,
  )!;
  return {
    file: config.file,
    value: optionValue(config, !config.default),
    action: config.default ? "关闭" : "开启",
  };
}

export function embeddedResult(set: string, row: string) {
  const group = (examples as unknown as Summary[]).find((s) => s.id === set)!;
  const item = group.rows.find((r) => r.id === row)!;
  return {
    label: item.label,
    path: runPath(group) + "?row=" + row,
    reading: item.readings[0],
    count: item.count,
  };
}

export function menuFor(target: Target, current: Article) {
  const pages = articles.flatMap((a) => resolveArticle(a, target) ?? []);
  return ["配置参考", "使用指南"].map((title, index) => ({
    title,
    group: index === 0 ? "世界生成" : undefined,
    entries: pages
      .filter((a) => Boolean(a.id) === (index === 0))
      .map((a) => ({
        title: a.title,
        active: current.slug === a.slug,
        path: articlePath(target, a.slug),
      })),
  }));
}

export function availableVersions(page: Article) {
  return targets
    .filter((t) => resolveArticle(page, t))
    .map((t) => ({
      path: articlePath(t, page.slug),
      label: t.game + " " + t.name + " · " + t.build,
    }));
}
