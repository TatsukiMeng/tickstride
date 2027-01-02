import { useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { useFile } from "@/lib/site";
import { FileContent } from "@/features/bench/file";

function Versions({ mods }: { mods: Record<string, string> }) {
  const [term, setTerm] = useState("");
  const target = useRef<HTMLDivElement>(null);
  const entries = Object.entries(mods);
  const items = entries.filter(([name, v]) =>
    (name + " " + v).toLowerCase().includes(term.trim().toLowerCase()),
  );
  const list = useVirtualizer({
    count: items.length,
    getScrollElement: () => target.current,
    estimateSize: () => 44,
    overscan: 6,
  });
  return (
    <div className="mod-list">
      <Field>
        <FieldLabel htmlFor="mod-search">
          注册 ID 与版本（{items.length} / {entries.length}）
        </FieldLabel>
        <Input
          id="mod-search"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            target.current?.scrollTo(0, 0);
          }}
          placeholder="输入模组 ID 或版本号"
        />
      </Field>
      {items.length ? (
        <div
          ref={target}
          className="mod-scroll"
          tabIndex={0}
          role="list"
          aria-label="模组注册 ID 与版本"
        >
          <div style={{ height: list.getTotalSize() }}>
            {list.getVirtualItems().map((v) => {
              const [name, version] = items[v.index];
              return (
                <div
                  key={name}
                  ref={list.measureElement}
                  role="listitem"
                  aria-setsize={items.length}
                  aria-posinset={v.index + 1}
                  data-index={v.index}
                  style={{ transform: "translateY(" + v.start + "px)" }}
                >
                  <code>{name}</code>
                  <span>{version}</span>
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
  const query = useFile<Record<string, string>>(url);
  return url ? (
    <FileContent request={query} name="模组清单">
      {(data) => <Versions mods={data} />}
    </FileContent>
  ) : (
    <Versions mods={mods} />
  );
}
