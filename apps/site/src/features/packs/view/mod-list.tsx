import { useModList, useMods } from "../viewmodel/use-mods";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { FileContent } from "@/shared/view/file-content";

function Versions({ mods }: { mods: Record<string, string> }) {
  const { term, target, items, search, list, total } = useMods(mods);
  return (
    <div className="grid gap-4">
      <Field>
        <FieldLabel htmlFor="mod-search">
          注册 ID 与版本（{items.length} / {total}）
        </FieldLabel>
        <Input
          id="mod-search"
          value={term}
          onChange={(e) => search(e.target.value)}
          placeholder="输入模组 ID 或版本号"
        />
      </Field>
      {items.length ? (
        <div
          ref={target}
          className="max-h-[340px] overflow-auto"
          tabIndex={0}
          role="list"
          aria-label="模组注册 ID 与版本"
        >
          <div className="relative" style={{ height: list.getTotalSize() }}>
            {list.getVirtualItems().map((v) => {
              const [name, version] = items[v.index];
              return (
                <div
                  key={name}
                  ref={list.measureElement}
                  role="listitem"
                  className="absolute top-0 left-0 grid w-full grid-cols-2 gap-3 border-t px-1 py-2.5 [overflow-wrap:anywhere]"
                  aria-setsize={items.length}
                  aria-posinset={v.index + 1}
                  data-index={v.index}
                  style={{ transform: "translateY(" + v.start + "px)" }}
                >
                  <code>{name}</code>
                  <span className="text-right text-sm text-muted-foreground">{version}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <p role="status">没有匹配的注册记录。</p>
      )}
    </div>
  );
}
export default function ModList({ url, mods }: { url?: string; mods: Record<string, string> }) {
  const query = useModList(url);
  return url ? (
    <FileContent request={query} name="模组清单">
      {(data) => <Versions mods={data} />}
    </FileContent>
  ) : (
    <Versions mods={mods} />
  );
}
