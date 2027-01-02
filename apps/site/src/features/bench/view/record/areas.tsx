import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { amount } from "@results/metrics";
import { useAreas } from "../../viewmodel/use-breakdown";
import type { BreakdownProps } from "../../model/stages";
import { Note } from "@/shared/view/layout";
import { ReadingTable } from "./reading-table";
import { Change } from "../charts/common";

const line =
  "grid w-full grid-cols-3 items-center gap-x-2 gap-y-1 py-3 text-right text-sm sm:grid-cols-[minmax(5rem,1.25fr)_minmax(6.8rem,1.2fr)_repeat(3,minmax(0,1fr))] xl:text-base";

export function Areas(props: BreakdownProps) {
  const { labels, rows, batch, toggle, selection, contrast } = useAreas(props);
  return (
    <div className="my-2 grid">
      <div className={cn(line, "text-muted-foreground")}>
        <span className="text-left max-sm:hidden">区域</span>
        <span className="text-left max-sm:hidden">起始区块</span>
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
        <span>耗时变化</span>
      </div>
      {rows.map(({ number, label, position, reading: m }) => (
        <Button
          key={number}
          variant="ghost"
          aria-pressed={number === batch}
          onClick={() => void toggle(number)}
          className={cn(
            line,
            "h-auto justify-normal rounded-none border-0 border-t border-border px-0 whitespace-normal hover:bg-accent aria-pressed:bg-accent aria-pressed:text-primary aria-pressed:shadow-[-5px_0_var(--blue)]",
          )}
        >
          <span className="text-left font-semibold text-balance max-sm:col-span-2">{label}</span>
          <span className="font-mono text-[.87em] whitespace-nowrap sm:text-left">{position}</span>
          <strong>{amount(m.before, m.unit)}</strong>
          <strong>{amount(m.after, m.unit)}</strong>
          <Change m={m} />
        </Button>
      ))}
      {contrast && !selection && (
        <section className="border-t pt-5">
          <h3>结构选址与放置</h3>
          <Note>
            这两处在原包里查询整列的次数相差最大。耗时来自单独录制的阶段数据。放置按区块计次。
          </Note>
          <div className="mt-3 grid gap-5 sm:grid-cols-2">
            {contrast.map(({ label, count, calls, start, placement, reading }) => (
              <div className="grid gap-1.5 border-l-2 pl-3 text-sm" key={label}>
                <div className="flex justify-between gap-2 font-semibold">
                  {label}{" "}
                  <span>
                    {props.metric.label} <Change m={reading} />
                  </span>
                </div>
                <span>
                  整列查询 {count} 次{calls && "，结构放置 " + calls + " 次"}
                </span>
                {start && (
                  <span>
                    选址　{amount(start.before, "秒")} → {amount(start.after, "秒")}
                  </span>
                )}
                {placement && (
                  <span>
                    放置　{amount(placement.before, "秒")} → {amount(placement.after, "秒")}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
      {selection && (
        <div className="mt-3 grid gap-4 bg-secondary p-3 sm:px-5" aria-live="polite">
          <ReadingTable set={props.set} caption={selection.title} list={selection.rounds} />
          {selection.context && selection.context.measurements.length > 0 && (
            <div>
              {selection.context.note && (
                <p className="mb-2 text-sm sm:text-base">{selection.context.note}</p>
              )}
              {selection.context.placements && (
                <p className="mb-2 text-sm sm:text-base">
                  结构放置按区块计次，原包每轮 {amount(selection.context.placements.before, "次")}
                  ，加装后 {amount(selection.context.placements.after, "次")}。
                </p>
              )}
              <ReadingTable
                set={props.set}
                caption="阶段录制 · 平均覆盖时间"
                list={selection.context.measurements}
              />
              <Note>同一阶段内重叠的时间只算一次。各阶段可同时进行。</Note>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
