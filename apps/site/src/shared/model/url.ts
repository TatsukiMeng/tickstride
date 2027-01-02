export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, "");
export type Params = Record<string, string | number | boolean | undefined>;
export function withParams(path: string, params: Params) {
  const q = new URLSearchParams();
  for (const [key, v] of Object.entries(params))
    if (v !== undefined && v !== "") q.set(key, String(v));
  return path + (q.size ? "?" + q : "");
}
export function destination(path: string, build?: string) {
  const [to, q] = path.split("?");
  const search = Object.fromEntries(new URLSearchParams(q));
  if (build && !to.startsWith("/docs/") && !search.build) search.build = build;
  return { to, search };
}
