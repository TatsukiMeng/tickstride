import { useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { useFilters } from "@/shared/viewmodel/use-location";
import {
  clearFilters,
  filterFrom,
  filterOptions,
  filterParams,
  selectedFilters,
  toggleItem,
  type Attributes,
  type Filter,
} from "../model/filters";

export function useFilterPanel() {
  const { params, update } = useFilters();
  const [open, setOpen] = useState(false);
  const initial = filterFrom(params);
  return {
    open,
    setOpen,
    initial,
    selected: selectedFilters(initial),
    clear: () => update(clearFilters),
    close: () => setOpen(false),
    submit: (filter: Filter) => {
      setOpen(false);
      void update(filterParams(filter));
    },
  };
}

export type FilterDraft = { entries: Attributes[]; initial: Filter; submit: (f: Filter) => void };
export function useFilterDraft({ entries, initial, submit }: FilterDraft) {
  const form = useForm({ defaultValues: initial, onSubmit: ({ value }) => submit(value) });
  const values = useStore(form.store, (s) => s.values);
  return {
    ...filterOptions(entries, values),
    match: values.match,
    setMatch: (items: unknown[]) => {
      if (items.length) form.setFieldValue("match", String(items[0]));
    },
    toggle: (name: string) => form.setFieldValue("mods", toggleItem(values.mods, name)),
    change: (key: Exclude<keyof Filter, "mods" | "match">, value: string) =>
      form.setFieldValue(key, value),
    submit: () => form.handleSubmit(),
    reset: () => form.reset(filterFrom({})),
  };
}
