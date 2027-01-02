import { useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useFile } from "@/shared/viewmodel/use-file";
import { searchMods } from "../model/packs";

export function useModList(url?: string) {
  return useFile<Record<string, string>>(url);
}
export function useMods(mods: Record<string, string>) {
  const [term, setTerm] = useState("");
  const target = useRef<HTMLDivElement>(null);
  const entries = useMemo(() => Object.entries(mods), [mods]);
  const items = useMemo(() => searchMods(entries, term), [entries, term]);
  const list = useVirtualizer({
    count: items.length,
    getScrollElement: () => target.current,
    estimateSize: () => 44,
    overscan: 6,
  });
  function search(value: string) {
    setTerm(value);
    target.current?.scrollTo(0, 0);
  }
  return { term, target, total: entries.length, items, search, list };
}
