import type { Summary, SummaryRow } from "@results/model";
import type { Params } from "@/shared/model/url";
import { packName } from "@/features/bench/model/measure";

export const facets = ["pack", "cpu", "os", "arch"] as const;
export const facetText = { pack: "整合包", cpu: "处理器", os: "系统", arch: "架构" };
export type Filter = {
  mods: string[];
  match: string;
  pack: string;
  cpu: string;
  os: string;
  arch: string;
};
export function filterFrom(params: Params): Filter {
  return {
    mods: String(params.mods ?? "")
      .split(",")
      .filter(Boolean),
    match: String(params.match ?? "only"),
    pack: String(params.pack ?? ""),
    cpu: String(params.cpu ?? ""),
    os: String(params.os ?? ""),
    arch: String(params.arch ?? ""),
  };
}
export function filterParams(f: Filter): Params {
  return {
    mods: f.mods.join(",") || undefined,
    match: f.mods.length && f.match !== "only" ? f.match : undefined,
    pack: f.pack || undefined,
    cpu: f.cpu || undefined,
    os: f.os || undefined,
    arch: f.arch || undefined,
  };
}
export const clearFilters = filterParams(filterFrom({}));
export function attributes(set: Summary, row: Pick<SummaryRow, "environmentId" | "optimizers">) {
  const env = set.environments[row.environmentId];
  return {
    pack: packName(set),
    cpu: env.cpu ?? "未记录",
    os: env.os,
    arch: env.arch.toUpperCase(),
    mods: row.optimizers,
  };
}
export type Attributes = ReturnType<typeof attributes>;
export function accepts(a: Attributes, f: Filter) {
  if (!facets.every((k) => !f[k] || f[k] === a[k])) return false;
  if (!f.mods.length) return true;
  if (f.match === "any") return f.mods.some((m) => a.mods.includes(m));
  return (
    (f.match !== "only" || a.mods.length === f.mods.length) &&
    f.mods.every((m) => a.mods.includes(m))
  );
}
export function toggleItem(items: string[], key: string) {
  return items.includes(key) ? items.filter((v) => v !== key) : [...items, key];
}

export function selectedFilters(filter: Filter) {
  return [...filter.mods, ...facets.map((k) => filter[k]).filter(Boolean)];
}

export function filterOptions(entries: Attributes[], values: Filter) {
  const distinct = (xs: string[]) => [...new Set(xs)];
  const count = (diff: Partial<Filter>) =>
    entries.filter((e) => accepts(e, { ...values, ...diff })).length;
  const mods = distinct([...entries.flatMap((e) => e.mods), ...values.mods]).map((name) => ({
    name,
    checked: values.mods.includes(name),
    count: count({ mods: distinct([...values.mods, name]), match: "contains" }),
  }));
  const fields = facets.map((key) => ({
    key,
    label: facetText[key],
    value: values[key],
    options: distinct(["", ...entries.map((e) => e[key]), values[key]]).map((value) => ({
      value,
      label: (value || "全部") + "（" + count({ [key]: value }) + "）",
    })),
  }));
  return { mods, fields, count: count({}) };
}
