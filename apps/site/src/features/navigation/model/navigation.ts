import { articlePath, targetId, type Target } from "@/shared/model/content";

export function navItems(target: Target, pathname: string) {
  return [
    ["使用指南", articlePath(target, "guide/install"), "/guide/"],
    ["配置参考", articlePath(target, "config/worldgen/columns"), "/config/"],
    ["性能实测", "/bench/worldgen/", "/bench/"],
    ["整合包", "/packs/", "/packs/"],
  ].map(([title, path, fragment]) => ({ title, path, active: pathname.includes(fragment) }));
}

export function switchDocument(pathname: string, from: Target, to: Target) {
  const slug = pathname.split("/docs/" + targetId(from) + "/")[1];
  if (slug) return articlePath(to, slug.replace(/\/$/, ""));
}
