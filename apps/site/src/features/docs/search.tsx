import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useStaticSearch } from "fumadocs-core/search/client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Links } from "@/components/navigation";
import { articlePath, targetId, normalizeKey, resolveArticle, type Target } from "@/lib/content";
import worldgen from "../../../content/worldgen.json";
import { componentPath, packPath } from "@/lib/content";
import { articles, asset, directory } from "@/lib/site";

export default function SearchBox({ target, close }: { target: Target; close: () => void }) {
  const [input, set] = useState("");
  const { data, isLoading, error, onSearchChange } = useStaticSearch({
    search: { tolerance: 0, threshold: 0 },
    from: asset("search/" + targetId(target) + ".json"),
  });
  const key = normalizeKey(input);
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
  if (data?.query === key)
    for (const r of data.items) {
      if (r.type !== "table" && !results.some((i) => i.url === r.url))
        results.push({
          title: r.content,
          url: r.url,
          kind: r.breadcrumbs?.[0] ?? "相关内容",
        });
    }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogTitle>搜索 Tickstride</DialogTitle>
        <small>
          {target.game} · {target.name} · {target.build}
        </small>
        <Input
          autoFocus
          aria-label="搜索文档和实测"
          value={input}
          placeholder="输入功能名、模组或完整启动参数"
          onChange={(e) => {
            set(e.target.value);
            onSearchChange(normalizeKey(e.target.value));
          }}
        />
        <div
          className="search-hits"
          role="region"
          aria-label="搜索结果"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) close();
          }}
        >
          {key &&
            results.map((r) => (
              <Links path={r.url} key={r.url}>
                <small>{r.kind}</small>
                {r.title}
              </Links>
            ))}
          {key && !results.length && (
            <p role="status">
              {isLoading ? "搜索中…" : error ? "索引加载失败" : "没有匹配的文档或实测"}
            </p>
          )}
          {!key && <p>可搜索「结构选址」「含水层」或「落幕曲」。</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
