import type { Reading, Summary, SummaryRow } from "@results/model";
import { amount, percent, workload, queries } from "@results/metrics";
import { Change, changeColor } from "./common";
import { axisMax, sampleCount } from "./measure";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function Bars({
  m,
  labels,
  scale,
  compact = false,
}: {
  m: Reading;
  labels: Summary["comparison"];
  scale?: number;
  compact?: boolean;
}) {
  const max = scale ?? axisMax(Math.max(m.before ?? 0, m.after));
  const ticks = compact ? [] : max % 4 === 0 && max >= 4 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1];
  return (
    <div className={compact ? "bars compact" : "bars"} role="group" aria-label={m.label}>
      {[m.before, m.after].map((value, i) => (
        <div key={i} className="bar-row">
          <span className={compact ? "sr-only" : "bar-key"}>{labels[i]}</span>
          <span className="track" aria-hidden>
            <i style={{ width: ((value ?? 0) / max) * 100 + "%" }} />
          </span>
          <strong>{amount(value, m.unit)}</strong>
        </div>
      ))}
      {!compact && (
        <div className="bar-axis" aria-hidden>
          {ticks.map((p) => (
            <span key={p} style={{ left: p * 100 + "%" }}>
              {Number((p * max).toPrecision(5))}
              {p === 1 ? m.unit : ""}
            </span>
          ))}
        </div>
      )}
    </div>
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
    <section className="chart-block">
      <div className="section-title">
        <h2>{title}</h2>
        <Change m={m} />
      </div>
      {sub && <p className="subtle">{sub}</p>}
      <Bars m={m} labels={set.comparison} />
    </section>
  );
}
export function Overview({ set, row, m }: { set: Summary; row: SummaryRow; m: Reading }) {
  const n = m.difference;
  return (
    <div className="overview">
      {set.kind === "queries" && (
        <p className="plot-description">{queries[m.label]?.work ?? m.label}</p>
      )}
      <Bars m={m} labels={set.comparison} />
      <div className="total-change" aria-live="polite">
        <strong className={changeColor(m)}>
          {n === undefined ? (
            "单侧实测"
          ) : n === 0 ? (
            "耗时相同"
          ) : (
            <>
              {set.kind === "generation" ? set.input.areas!.length + " 区合计" : "每批"}
              {n < 0 ? "减少" : "增加"} {amount(Math.abs(n), m.unit)}
              {m.percent !== undefined && "（" + percent(m.percent) + "）"}
            </>
          )}
        </strong>
        <small>
          {sampleCount(row)}
          {m.lowerCount !== undefined && " · " + m.lowerCount + " 轮用时缩短"}
          {row.singleRunReason && " · " + row.singleRunReason}
        </small>
      </div>
      {m.id === "ready" && (
        <p className="subtle">
          每个区域中心的 {set.input.side! ** 2}{" "}
          个区块都能开始游戏更新时停止计时。外围两圈可能还在生成。
        </p>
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
  onChange: (id: string) => void;
  label?: string;
}) {
  const w = workload(set);
  return (
    <Tabs className="metric-tabs" value={m.id} onValueChange={(v) => onChange(String(v))}>
      <TabsList variant="line" aria-label={label}>
        {values.map((r) => (
          <TabsTrigger value={r.id} key={r.id}>
            {r.label}
            {set.kind === "generation" &&
              " · " + (r.id === "full" ? w.total : w.center) + " 个区块"}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
