import { useStaticSearch } from "fumadocs-core/search/client";
import { useState } from "react";
import { normalizeKey, targetId, type Target } from "@/shared/model/content";
import { asset } from "@/shared/model/url";
import { localResults } from "../model/search";
export function useSearch(target: Target) {
  const [input, set] = useState("");
  const { data, isLoading, error, onSearchChange } = useStaticSearch({
    search: { tolerance: 0, threshold: 0 },
    from: asset("search/" + targetId(target) + ".json"),
  });
  const key = normalizeKey(input);
  const results = localResults(key, target);
  if (data?.query === key)
    for (const r of data.items) {
      if (r.type !== "table" && !results.some((i) => i.url === r.url))
        results.push({
          title: r.content,
          url: r.url,
          kind: r.breadcrumbs?.[0] ?? "相关内容",
        });
    }
  function change(value: string) {
    set(value);
    onSearchChange(normalizeKey(value));
  }
  const message = !key
    ? "可搜索「结构选址」「含水层」或「落幕曲」。"
    : error
      ? "索引加载失败"
      : isLoading
        ? "搜索中…"
        : "没有匹配的文档或实测";
  return { input, results, message, change, isLoading };
}
