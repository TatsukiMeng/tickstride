import { useLocation, useNavigate, useHydrated, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import options from "../../content/targets.json";
import pages from "@data/articles.json";
import listings from "@data/directory.json";
import type { Listing } from "@results/catalog";
import type { Summary } from "@results/model";
import { targetId, type Article, type Target } from "./content";
export const targets: Target[] = options;
export const articles: Article[] = pages;
export const directory = listings as Listing[];
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, "");
export type Params = Record<string, string | number | boolean | undefined>;
function useParams() {
  const search = useLocation({ select: (l) => l.search });
  // 同一个预渲染文件服务于所有筛选组合。首帧沿用静态内容，接管后再恢复地址栏状态。
  return (useHydrated() ? search : {}) as Params;
}
export function useTarget() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const params = useParams();
  return (
    targets.find((t) => pathname.includes("/docs/" + targetId(t) + "/")) ??
    targets.find((t) => t.build === params.build) ??
    targets[0]
  );
}
export function useFilters() {
  const params = useParams(),
    navigate = useNavigate();
  function update(changes: Params, resetScroll = false) {
    return navigate({ to: "./", search: { ...params, ...changes }, resetScroll });
  }
  return { params, update };
}
export function withParams(path: string, params: Params) {
  const q = new URLSearchParams();
  for (const [key, v] of Object.entries(params))
    if (v !== undefined && v !== "") q.set(key, String(v));
  return path + (q.size ? "?" + q : "");
}
const summaries = import.meta.glob<Summary>("../../.generated/sets/*.json", { import: "default" });
export async function getSummary(id: string) {
  const load = summaries["../../.generated/sets/" + id + ".json"];
  if (!load) throw notFound();
  return load();
}
export function getSets(accept: (item: Listing) => boolean) {
  const items = directory.filter(accept);
  if (!items.length) throw notFound();
  return Promise.all(items.map((s) => getSummary(s.id)));
}
export function useFile<T>(url?: string) {
  return useQuery<T>({
    queryKey: ["file", url],
    enabled: !!url,
    queryFn: async ({ signal }) => {
      const res = await fetch(asset(url!), { signal });
      if (!res.ok) throw Error(String(res.status));
      return res.json();
    },
  });
}
