import { SlidersHorizontal } from "lucide-react";
import { Field, FieldLabel, FieldLegend, FieldSet, FieldGroup } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Choice } from "@/shared/view/choice";
import { useFilterPanel, useFilterDraft, type FilterDraft } from "../../viewmodel/use-filter-panel";
import type { Attributes } from "../../model/filters";

function Options({ close, ...props }: FilterDraft & { close: () => void }) {
  const vm = useFilterDraft(props);
  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void vm.submit();
      }}
    >
      <FieldSet>
        <FieldLegend>原有优化模组</FieldLegend>
        <FieldGroup className="grid grid-cols-1 gap-3 min-[26.25rem]:grid-cols-2">
          {vm.mods.map(({ name, count, checked }) => (
            <Field orientation="horizontal" key={name}>
              <FieldLabel className="w-full">
                <Checkbox checked={checked} onCheckedChange={() => vm.toggle(name)} />
                {name}
                <small className="ml-auto">{count}</small>
              </FieldLabel>
            </Field>
          ))}
        </FieldGroup>
        <ToggleGroup
          size="sm"
          variant="outline"
          aria-label="组合匹配方式"
          className="max-w-full flex-wrap"
          value={[vm.match]}
          onValueChange={vm.setMatch}
        >
          <ToggleGroupItem value="only">只看这套组合</ToggleGroupItem>
          <ToggleGroupItem value="contains">包含所选模组</ToggleGroupItem>
          <ToggleGroupItem value="any">分别查看</ToggleGroupItem>
        </ToggleGroup>
      </FieldSet>
      <FieldGroup className="grid grid-cols-2 gap-3">
        {vm.fields.map(({ key, label, value, options }) => (
          <Field key={key}>
            <FieldLabel htmlFor={"facet-" + key}>{label}</FieldLabel>
            <Choice
              label={label}
              id={"facet-" + key}
              value={value}
              options={options}
              onChange={(v) => vm.change(key, v)}
              className="w-full"
            />
          </Field>
        ))}
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={vm.reset}>
          清空筛选
        </Button>
        <Button type="button" variant="outline" onClick={close}>
          取消
        </Button>
        <Button type="submit">应用（{vm.count}）</Button>
      </DialogFooter>
    </form>
  );
}

export function FilterPanel({ entries }: { entries: Attributes[] }) {
  const vm = useFilterPanel();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Dialog open={vm.open} onOpenChange={vm.setOpen}>
        <DialogTrigger render={<Button variant="outline" />}>
          <SlidersHorizontal data-icon="inline-start" />
          筛选{vm.selected.length ? " · " + vm.selected.length : ""}
        </DialogTrigger>
        <DialogContent className="max-h-[91svh] overflow-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>筛选实测</DialogTitle>
          </DialogHeader>
          {vm.open && (
            <Options entries={entries} initial={vm.initial} submit={vm.submit} close={vm.close} />
          )}
        </DialogContent>
      </Dialog>
      {vm.selected.length > 0 && (
        <>
          <small>{vm.selected.join(" · ")}</small>
          <Button variant="link" onClick={vm.clear}>
            清空筛选
          </Button>
        </>
      )}
    </div>
  );
}
