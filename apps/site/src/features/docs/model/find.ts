import { targets, articles } from "@/shared/model/catalog";
export function findArticle(slug: string) {
  const [game, loader, build, ...parts] = slug.replace(/\/$/, "").split("/");
  const target = targets.find((t) => t.build === build && t.game === game && t.loader === loader);
  const page = articles.find((p) => p.slug === parts.join("/"));
  return target && page ? { page, target } : undefined;
}
