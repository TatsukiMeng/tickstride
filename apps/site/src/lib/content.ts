export type Target = {
  game: string;
  loader: string;
  name: string;
  range: string;
  build: string;
  options: string[];
  download?: string;
};
export type Article = {
  path: string;
  slug: string;
  title: string;
  order: number;
  aliases: string[];
  id?: string;
  key?: string;
  side?: string;
  activation?: string;
  default?: boolean;
  file?: string;
  type?: string;
  builds?: string[];
  values?: boolean[];
  reference?: string;
  description?: string;
  component?: string;
  overrides?: Record<string, Partial<Article>>;
};
export function resolveArticle(page: Article, target: Target) {
  if (page.id && !target.options.includes(page.id)) return;
  if (page.builds && !page.builds.includes(target.build)) return;
  return { ...page, ...page.overrides?.[target.build] };
}
export const targetId = (target: Target) => [target.game, target.loader, target.build].join("/");
export const articlePath = (target: Target, slug: string) =>
  "/docs/" + targetId(target) + "/" + slug + "/";
export const optionValue = (page: Article, value: boolean) => "-D" + page.key + "=" + String(value);
export const normalizeKey = (key: string) =>
  key.trim().replace(/^-D/, "").split("=")[0].trim().toLowerCase();
export const runPath = (set: { module: string; id: string }) =>
  "/bench/" + set.module + "/runs/" + set.id + "/";
export const packPath = (pack: { id: string; version: string }) =>
  "/packs/" + pack.id + "/" + pack.version + "/";
export const componentPath = (id: string, module = "worldgen") =>
  "/bench/" + module + "/components/" + id + "/";
export const repo = "https://github.com/TatsukiMeng/tickstride";
