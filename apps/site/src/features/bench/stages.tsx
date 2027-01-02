import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { Detail, Reading, Summary } from "@results/model";
import { amount } from "@results/metrics";
import { Links } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useFilters } from "@/lib/site";
import { componentPath } from "@/lib/content";
import { Change } from "./common";
import { axisMax, tableReading } from "./measure";
import { Bars } from "./plots";
import worldgen from "../../../content/worldgen.json";

export function ReadingTable({
  list,
  set,
  caption,
}: {
  list: Reading[];
  set: Summary;
  caption: string;
}) {
  return (
    <Table className="results-table" aria-label={caption}>
      <TableHeader>
        <TableRow>
          <TableHead>{caption}</TableHead>
          {set.comparison.map((v) => (
            <TableHead key={v}>{v}</TableHead>
          ))}
          <TableHead>变化</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.map(tableReading).map((m) => (
          <TableRow key={m.id}>
            <TableCell>{m.label}</TableCell>
            <TableCell>{amount(m.before, m.unit)}</TableCell>
            <TableCell>{amount(m.after, m.unit)}</TableCell>
            <TableCell>
              <Change m={m} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
type Props = { set: Summary; detail: Detail; metric: Reading };
export function Areas({ set, detail, metric }: Props) {
  const { params, update } = useFilters();
  const batch = Number(params.batch);
  return (
    <div className="area-table">
      <div className="area-head">
        <span>区域</span>
        <span>起始区块</span>
        {set.comparison.map((v, i) => (
          <span key={v}>{i && v === "加装 Tickstride 后" ? "加装后" : v}</span>
        ))}
        <span>耗时变化</span>
      </div>
      {set.input.areas?.map((area, i) => {
        const m = detail.areas[i].find((x) => x.id === metric.id)!;
        return (
          <Button
            key={i}
            variant="ghost"
            className="area-line"
            aria-pressed={batch === i + 1}
            onClick={() =>
              void update({
                batch: batch === i + 1 ? undefined : i + 1,
                stage: undefined,
              })
            }
          >
            <span>{area.label ?? "区域 " + (i + 1)}</span>
            <span className="mono">
              {area.x}, {area.z}
            </span>
            <strong>{amount(m.before, m.unit)}</strong>
            <strong>{amount(m.after, m.unit)}</strong>
            <Change m={m} />
          </Button>
        );
      })}
    </div>
  );
}
const labels: Record<string, string> = worldgen.stages;
const code = (id: string) => id.replace("minecraft:", "");
export function Stages({ set, detail }: { set: Summary; detail: Detail }) {
  const { params, update } = useFilters();
  const sorted = Object.keys(labels).flatMap((id) =>
    detail.stages.filter((stage) => stage.id === id),
  );
  const extra = detail.stages.filter((s) => !(s.id in labels));
  const format = String(params.stat ?? "coveredNs");
  const choices =
    sorted.find((s) => s.metrics.some((m) => m.id === "coveredNs"))?.metrics ??
    sorted[0]?.metrics ??
    [];
  const choice = choices.find((x) => x.id === format) ?? choices[0];
  const main = sorted.flatMap((s) => {
    const m = s.metrics.find((v) => v.id === choice?.id);
    return m ? [{ s, m }] : [];
  });
  const scale = axisMax(Math.max(0, ...main.flatMap(({ m }) => [m.before ?? 0, m.after])));
  return (
    <div className="stages">
      <div className="stage-controls">
        <p>
          {choice?.id === "coveredNs"
            ? "同一阶段的并行任务只计一次。不同阶段会重叠。"
            : "每项统计包含全部计时区域。"}{" "}
        </p>
        {!!choices.length && (
          <NativeSelect
            value={choice.id}
            aria-label="阶段统计指标"
            onChange={(e) => void update({ stat: e.target.value })}
          >
            {choices.map((v) => (
              <NativeSelectOption key={v.id} value={v.id}>
                {v.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </div>
      <div className="stage-legend">
        <span>{choice?.label}</span>
        <span>
          <i /> {set.comparison[0]}
        </span>
        <span>
          <i /> {set.comparison[1]}
        </span>
      </div>
      {main.map(({ s, m }) => {
        const expanded = params.stage === code(s.id);
        const links = worldgen.components.filter(
          (c) => c.stage === s.id || (s.id === "minecraft:noise" && c.id === "aquifer"),
        );
        return (
          <section key={s.id}>
            <Button
              variant="ghost"
              className="stage-button"
              aria-expanded={expanded}
              onClick={() =>
                void update({
                  stage: expanded ? undefined : code(s.id),
                  batch: undefined,
                })
              }
            >
              <span>{labels[s.id]}</span>
              <Bars m={m} labels={set.comparison} compact scale={scale} />
              <Change m={m} />
              <ChevronDown />
            </Button>
            {expanded && (
              <div className="stage-breakdown">
                <ReadingTable set={set} list={[s.count, ...s.metrics]} caption={labels[s.id]} />
                {links.map((c) => (
                  <Links key={c.id} path={componentPath(c.id)}>
                    {c.title} <ArrowUpRight />
                  </Links>
                ))}
              </div>
            )}
          </section>
        );
      })}
      {!!extra.length && (
        <div className="stage-extra">
          <h3>任务执行与排队</h3>
          <ReadingTable
            set={set}
            caption="单次任务中位数"
            list={extra.map((s) => ({ ...s.metrics[0], id: s.id, label: s.id }))}
          />
          <details>
            <summary>任务数与分位数</summary>
            {extra.map((s) => (
              <ReadingTable key={s.id} set={set} caption={s.id} list={[s.count, ...s.metrics]} />
            ))}
          </details>
        </div>
      )}
    </div>
  );
}
export function Breakdown(props: Props) {
  const { set, detail } = props;
  const { params, update } = useFilters();
  const stage = detail.stages.length && (params.stage || params.view === "stages");
  return (
    <Tabs
      className="breakdown"
      value={stage ? "stages" : "areas"}
      onValueChange={(v) =>
        void update({
          view: v === "stages" ? "stages" : undefined,
          stage: undefined,
          batch: undefined,
        })
      }
    >
      <TabsList variant="line" aria-label="耗时明细">
        <TabsTrigger value="areas">分区耗时</TabsTrigger>
        {detail.stages.length > 0 && (
          <TabsTrigger value="stages">各阶段耗时 · {set.input.areas?.length} 区合计</TabsTrigger>
        )}
      </TabsList>
      <TabsContent value="areas">
        <Areas {...props} />
      </TabsContent>
      <TabsContent value="stages">
        <Stages set={set} detail={detail} />
      </TabsContent>
    </Tabs>
  );
}
