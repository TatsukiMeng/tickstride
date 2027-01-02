import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { SlidersHorizontal } from "lucide-react";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useFilters } from "@/lib/site";
import {
  accepts,
  filterFrom,
  filterParams,
  facets,
  facetText,
  clearFilters,
  toggleItem,
  type Attributes,
  type Filter,
} from "./filters";
const distinct = (xs: string[]) => [...new Set(xs)];
function Options({
  entries,
  initial,
  submit,
  close,
}: {
  entries: Attributes[];
  initial: Filter;
  submit: (f: Filter) => void;
  close: () => void;
}) {
  const form = useForm({ defaultValues: initial, onSubmit: ({ value }) => submit(value) });
  const mods = distinct([...entries.flatMap((e) => e.mods), ...initial.mods]);
  return (
    <form
      className="filter-form"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Subscribe selector={(s) => s.values}>
        {(values) => {
          const count = (diff: Partial<Filter>) =>
            entries.filter((e) => accepts(e, { ...values, ...diff })).length;
          return (
            <>
              <FieldSet>
                <FieldLegend>原有优化模组</FieldLegend>
                <form.Field name="mods">
                  {(field) => (
                    <div className="mod-checks">
                      {mods.map((name) => (
                        <Field orientation="horizontal" key={name}>
                          <FieldLabel>
                            <Checkbox
                              checked={field.state.value.includes(name)}
                              onCheckedChange={() =>
                                field.handleChange(toggleItem(field.state.value, name))
                              }
                            />
                            {name}
                            <small>
                              {count({
                                mods: distinct([...values.mods, name]),
                                match: "contains",
                              })}
                            </small>
                          </FieldLabel>
                        </Field>
                      ))}
                    </div>
                  )}
                </form.Field>
                <form.Field name="match">
                  {(field) => (
                    <ToggleGroup
                      variant="outline"
                      size="sm"
                      aria-label="组合匹配方式"
                      value={[field.state.value]}
                      onValueChange={(v) => {
                        if (v[0]) field.handleChange(String(v[0]));
                      }}
                    >
                      <ToggleGroupItem value="only">只看这套组合</ToggleGroupItem>
                      <ToggleGroupItem value="contains">包含所选模组</ToggleGroupItem>
                      {values.match === "any" && (
                        <ToggleGroupItem value="any">分别查看</ToggleGroupItem>
                      )}
                    </ToggleGroup>
                  )}
                </form.Field>
              </FieldSet>
              <div className="facet-grid">
                {facets.map((key) => (
                  <form.Field name={key} key={key}>
                    {(field) => (
                      <Field>
                        <FieldLabel htmlFor={"facet-" + key}>{facetText[key]}</FieldLabel>
                        <NativeSelect
                          id={"facet-" + key}
                          value={field.state.value}
                          onChange={(e) => field.handleChange(e.target.value)}
                        >
                          <NativeSelectOption value="">
                            全部（{count({ [key]: "" })}）
                          </NativeSelectOption>
                          {distinct(entries.map((e) => e[key])).map((v) => (
                            <NativeSelectOption key={v} value={v}>
                              {v}（{count({ [key]: v })}）
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </Field>
                    )}
                  </form.Field>
                ))}
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => form.reset(filterFrom({}))}>
                  清空筛选
                </Button>
                <Button type="button" variant="outline" onClick={close}>
                  取消
                </Button>
                <Button type="submit">应用（{count({})}）</Button>
              </DialogFooter>
            </>
          );
        }}
      </form.Subscribe>
    </form>
  );
}
export function FilterPanel({ entries }: { entries: Attributes[] }) {
  const { params, update } = useFilters();
  const [open, set] = useState(false);
  const filter = filterFrom(params);
  const selected = [...filter.mods, ...facets.map((k) => filter[k]).filter(Boolean)];
  return (
    <div className="filter-bar">
      <Dialog open={open} onOpenChange={set}>
        <DialogTrigger render={<Button variant="outline" />}>
          <SlidersHorizontal data-icon="inline-start" />
          筛选{selected.length ? " · " + selected.length : ""}
        </DialogTrigger>
        <DialogContent className="filter-modal sm:max-w-lg">
          <DialogTitle>筛选实测</DialogTitle>
          {open && (
            <Options
              entries={entries}
              initial={filter}
              close={() => set(false)}
              submit={(f) => {
                set(false);
                void update(filterParams(f));
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {selected.length > 0 && (
        <>
          <span>{selected.join(" · ")}</span>
          <Button variant="link" onClick={() => void update(clearFilters)}>
            清空筛选
          </Button>
        </>
      )}
    </div>
  );
}
