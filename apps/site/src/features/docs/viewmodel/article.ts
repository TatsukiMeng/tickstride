import { use } from "react";
import { source } from "../model/source";
import { articles, targets } from "@/shared/model/catalog";
import { useTarget } from "@/shared/viewmodel/use-location";
import {
  articlePath,
  componentPath,
  repo,
  resolveArticle,
  type Article,
  type Target,
} from "@/shared/model/content";
import { asset } from "@/shared/model/url";
import { menuFor, availableVersions, optionExample } from "../model/articles";

export type ArticleProps = { page: Article; target: Target };
export function useIndex(section: "config" | "guide") {
  const target = useTarget();
  const page = articles.find((a) => (section === "guide" ? a.slug === "guide/install" : !!a.id))!;
  return { page, target };
}

export function articleViewModel({ page, target }: ArticleProps) {
  const config = resolveArticle(page, target);
  const crumbs: [string, string?][] = page.id
    ? [["配置参考", "/config/"], ["世界生成", "/bench/worldgen/"], [page.title]]
    : [["使用指南", "/docs/"], [page.title]];
  const missing =
    page.id && !target.options.includes(page.id)
      ? "这个版本没有" + page.title + "开关"
      : "这个版本还没有使用说明";
  return {
    config,
    crumbs,
    menu: menuFor(target, page),
    missing,
    versions: config ? [] : availableVersions(page),
  };
}

export function useArticle({ page, target }: ArticleProps) {
  const { body: Content, toc } = use(source.getPage(page.path)!.load());
  const metadata = page.id
    ? [page.default ? "默认开启" : "默认关闭", page.side, page.activation]
    : ["Minecraft " + target.game, target.name + " " + target.range];
  const columns = page.component === "columns";
  const picture = page.id
    ? {
        src: asset("art/" + (columns ? "village" : page.component) + ".svg"),
        caption: columns ? "村庄选址示意" : page.title + "示意",
        description: columns ? "蓝线标出建筑两侧的地形列。" : undefined,
      }
    : undefined;
  const related = page.component
    ? [{ title: page.title.replace(/优化$/, "") + "实测", path: componentPath(page.component) }]
    : [];
  if (columns && target.build === targets[0].build)
    related.push({
      title: "与 C2ME Forge 一起使用",
      path: articlePath(target, "guide/compatibility"),
    });
  const buildLink = target.download
    ? { href: target.download, title: "下载 Tickstride" }
    : { href: repo + "/tree/" + target.build, title: "查看构建 " + target.build + " 的源码" };
  return {
    Content,
    toc,
    metadata: metadata.join(" · "),
    picture,
    related,
    buildLink,
    artifact: "targets/" + target.game + "/" + target.loader + "/build/pack/tickstride.jar",
    example: (option: string) => optionExample(target, option),
    facts: [
      ["默认值", String(page.default)],
      ["可选值", page.values?.join(" / ")],
      ["配置方式", "JVM 启动参数"],
    ],
  };
}
