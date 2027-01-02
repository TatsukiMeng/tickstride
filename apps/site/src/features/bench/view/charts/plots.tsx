import { cn } from "cn";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Choice } from "@/shared/view/choice";
import { Note, SectionTitle } from "@/shared/view/layout";
import type { Reading, Summary, SummaryRow } from "@results/model";
import { queries } from "@results/metrics";
import { sampleLabel } from "@results/stats";
import { barScale, metricOptions, overviewLabel } from "../../viewmodel/chart";
import { Change, changeColor } from "./common";
import styles from "./bars.module.css";

type PairLabels = Summary["comparison"];

export function Legend({ labels }: { labels: PairLabels }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {labels.map((text, i) => (
        <span className="inline-flex items-center gap-1.5" key={text}>
          <i className={cn("inline-block h-2.5 w-5", i === 0 ? styles.baseline : "bg-primary")} />
          {text}
        </span>
      ))}
    </span>
  );
}

export function Bars({
  m,
  labels,
  scale,
  compact = false,
}: {
  m: Reading;
  labels: PairLabels;
  scale?: number;
  compact?: boolean;
}) {
  const { bars, ticks } = barScale(m, compact, scale);
  return (
    <span
      className={cn(
        "relative grid min-w-0",
        compact
          ? "w-full gap-1 text-sm"
          : [
              styles.scale,
              "gap-5 pb-[2.4em] text-[15px] sm:gap-[1.55em] sm:text-[clamp(16px,1.24vw,20px)]",
            ],
      )}
      role="group"
      aria-label={m.label}
    >
      {bars.map(({ label, width }, i) => (
        <span
          key={i}
          className={cn(
            "grid items-center",
            compact
              ? "grid-cols-[minmax(0,1fr)_7.7em]"
              : "grid-cols-[minmax(0,1fr)_var(--reading)] sm:grid-cols-[var(--label)_minmax(0,1fr)_var(--reading)]",
          )}
        >
          <span
            className={
              compact
                ? "sr-only"
                : "leading-snug font-semibold max-sm:col-span-full max-sm:mb-1 max-sm:text-sm"
            }
          >
            {labels[i]}
          </span>
          <span
            className={cn("block bg-muted", compact ? "h-2.5" : "h-[1.1em] sm:h-[1.25em]")}
            aria-hidden
          >
            <i
              className={cn("block h-full", i === 0 ? styles.baseline : "bg-primary")}
              style={{ width }}
            />
          </span>
          <strong
            className={cn("text-right whitespace-nowrap", compact ? "font-[560]" : "text-[1.15em]")}
          >
            {label}
          </strong>
        </span>
      ))}
      {!compact && (
        <span
          className="absolute right-(--reading) bottom-[1.75em] left-(--label) border-t border-baseline"
          aria-hidden
        >
          {ticks.map((t) => (
            <span
              key={t.position}
              className={cn(
                styles.tick,
                "absolute top-[.72em] -translate-x-1/2 font-mono text-[.76em] font-medium whitespace-nowrap text-muted-foreground",
              )}
              style={{ left: t.position }}
            >
              {t.label}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function Chart({
  title,
  sub,
  m,
  set,
}: {
  title: string;
  sub?: string;
  m: Reading;
  set: Summary;
}) {
  return (
    <section className="grid min-w-0 gap-4">
      <SectionTitle>
        <h2>{title}</h2>
        <strong className="text-xl">
          <Change m={m} />
        </strong>
      </SectionTitle>
      {sub && <Note className="mt-0">{sub}</Note>}
      <Bars m={m} labels={set.comparison} />
    </section>
  );
}

export function Overview({ set, row, m }: { set: Summary; row: SummaryRow; m: Reading }) {
  return (
    <div className="my-7 lg:my-9">
      {set.kind === "queries" && (
        <p className="mb-5 text-lg">{queries[m.label]?.work ?? m.label}</p>
      )}
      <Bars m={m} labels={set.comparison} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3" aria-live="polite">
        <strong className={cn("text-[clamp(19px,1.56vw,25px)] tracking-tight", changeColor(m))}>
          {overviewLabel(set, m)}
        </strong>
        <small>
          {sampleLabel(row)}
          {m.lowerCount !== undefined &&
            " · " + m.lowerCount + (m.unit === "次" ? " 轮次数减少" : " 轮用时缩短")}
        </small>
      </div>
      {row.singleRunReason && <Note>{row.singleRunReason}</Note>}
      {m.id === "ready" && (
        <Note>
          每个区域中心的 {set.input.side! ** 2}{" "}
          个区块都能开始游戏更新时停止计时。外围两圈可能还在生成。
        </Note>
      )}
    </div>
  );
}

export function MetricPicker({
  set,
  values,
  m,
  onChange,
  label = "计时终点",
}: {
  set: Summary;
  values: Reading[];
  m: Reading;
  onChange: (value: string) => void;
  label?: string;
}) {
  const options = metricOptions(set, values);
  const selector = <Choice label={label} value={m.id} options={options} onChange={onChange} />;
  if (options.length > 3)
    return (
      <div className="mt-5 flex items-center gap-3">
        <small>{label}</small>
        {selector}
      </div>
    );
  return (
    <div className="mt-5">
      <div className="sm:hidden">{selector}</div>
      <Tabs className="hidden sm:flex" value={m.id} onValueChange={(v) => onChange(String(v))}>
        <TabsList variant="line" aria-label={label}>
          {options.map((v) => (
            <TabsTrigger key={v.value} value={v.value}>
              {v.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
