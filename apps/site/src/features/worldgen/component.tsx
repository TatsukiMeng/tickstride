import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/components/navigation";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { articlePath, repo, runPath, resolveArticle } from "@/lib/content";
import { articles, useFile, useFilters, useTarget, withParams } from "@/lib/site";
import { queries, workload } from "@results/metrics";
import type { Detail, Reading, Summary, SummaryRow } from "@results/model";
import { Chart } from "@/features/bench/plots";
import { Rows } from "@/features/bench/common";
import { FileContent } from "@/features/bench/file";
import { HardwarePanel } from "@/features/bench/hardware";
import { ReadingTable } from "@/features/bench/stages";
import { Rounds } from "@/features/bench/record";
import { EnvironmentButton } from "@/features/bench/environment-button";
import { queryLabel, loaderName, sampleCount, metricFor } from "@/features/bench/measure";
import { Terrain, ComponentNav, type Component } from "./terrain";
import info from "../../../content/worldgen.json";

type Props = { set: Summary; row: SummaryRow; item: Component };
type Local = Props & { detail?: Detail; m: Reading };
function Related({ sets, item }: { sets: Summary[]; item: Component }) {
  const target = useTarget();
  const option = articles.find((a) => a.component === item.id);
  return (
    <div className="component-more">
      <div className="bench-links">
        {option && resolveArticle(option, target) && (
          <Links path={articlePath(target, option.slug)}>
            {option.title}设置 <ArrowUpRight />
          </Links>
        )}
        <a href={repo + "/blob/main/" + item.reference}>
          实现原理 <ArrowUpRight />
        </a>
      </div>
      {sets
        .filter((s) => s.scenario === "sites")
        .map((s) => (
          <section key={s.id}>
            <div className="section-title">
              <h2>
                {s.pack ? "整合包实测" : "整批生成"} · {workload(s).total} 个新区块
              </h2>
              <Links path={runPath(s)}>
                查看分区与阶段 <ArrowUpRight />
              </Links>
            </div>
            <p className="subtle">
              Tickstride {s.rows[0].artifact} · {loaderName(s)} · 加装前后
              {sampleCount(s.rows[0])}
            </p>
            <Rows set={s} />
          </section>
        ))}
    </div>
  );
}
function LocalQuery({ set, row, item, m, detail }: Local) {
  const readings = row.readings.filter((v) => item.queries?.includes(v.id));
  const { update } = useFilters();
  return (
    <>
      <Tabs
        className="local-picker"
        value={m.id}
        onValueChange={(id) => void update({ metric: String(id) })}
      >
        <TabsList variant="line" aria-label="查询方式">
          {readings.map((r) => (
            <TabsTrigger value={r.id} key={r.id}>
              {queryLabel(r.id)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <Chart title={m.label + "耗时"} m={m} sub={queries[m.label]?.work} set={set} />
      <ReadingTable set={set} caption="每批耗时" list={readings} />
      <p className="subtle local-caption">
        两侧都安装 Tickstride {row.artifact}，同时切换结构选址、群系采样和方块读写。
        {set.input.warmup}。
      </p>
      {detail && <Rounds set={set} m={m} detail={detail} />}
    </>
  );
}
function Experiment({ set, item, m, detail }: Local) {
  const stage = detail?.stages.find((v) => v.id === item.stage);
  const water = item.id === "aquifer";
  const w = workload(set);
  return (
    <>
      <Chart
        title={w.total + " 个新区块的生成耗时"}
        sub={set.input.areas!.length + " 个区域，每处 " + w.perArea + " 个区块"}
        m={m}
        set={set}
      />
      {stage && (
        <Chart
          title={water ? "单区块地形填充耗时" : "单区块地表处理耗时"}
          sub={"每次取 " + stage.count.after + " 个" + (water ? "填充" : "地表") + "任务的中位数"}
          m={stage.metrics[0]}
          set={set}
        />
      )}
      <p className="subtle local-caption">
        {water
          ? "地下水判定包含在地形填充中，未单独计时。"
          : "两侧都采用地表并行，实验组增加高度判断。"}
      </p>
    </>
  );
}
function MoreDetail({ set, detail, m, item, row }: Local & { detail: Detail }) {
  const stage = detail.stages.find((s) => s.id === item.stage);
  const prep = item.id === "aquifer" && detail.stages.find((s) => s.id === "minecraft:biomes");
  const list = [
    ...(stage
      ? [
          {
            ...stage.metrics[1],
            label: item.id === "aquifer" ? "后台填充 P95" : "地表任务 P95",
          },
        ]
      : []),
    ...(prep ? [{ ...prep.metrics[0], label: "群系阶段中位数（含高度预估）" }] : []),
    ...(set.kind === "generation" ? row.readings.slice(1) : []),
  ];
  return (
    <>
      {!!list.length && (
        <div className="component-metrics">
          <ReadingTable set={set} caption="同组实测" list={list} />
        </div>
      )}
      {set.kind === "generation" && <Rounds set={set} m={m} detail={detail} />}
    </>
  );
}
function Selected({
  sets,
  item,
  options,
}: {
  sets: Summary[];
  item: Component;
  options: { set: Summary; row: SummaryRow }[];
}) {
  const { params, update } = useFilters();
  const picked =
    options.find((x) => x.set.id === params.set && x.row.id === params.row) ?? options[0];
  const { set, row } = picked;
  const detail = useFile<Detail>(row.detailUrl);
  const values = row.readings.filter((r) => item.queries?.includes(r.id));
  const m =
    values.find((r) => r.id === params.metric) ??
    values.find((r) => r.id === "adjacent") ??
    values[0] ??
    metricFor(row, "full");
  const local = set.kind === "queries";
  const run = withParams(runPath(set), { row: row.id, metric: m.id });
  return (
    <>
      <div className="component-layout">
        <Terrain item={item} metric={m.id} work={local ? queries[m.label]?.work : undefined} />
        <section className="component-copy">
          <div className="section-title">
            <h1>{item.title}</h1>
            {item.experimental && <strong className="slower">仅供实验 · 正式版无此选项</strong>}
          </div>
          <p className="explanation">{item.summary}</p>
          <div className="choice-line">
            {options.length === 1 ? (
              <strong>
                {row.label}
                {row.artifact && " · " + row.artifact}
              </strong>
            ) : (
              <NativeSelect
                aria-label="选择实验组合"
                value={set.id + "~" + row.id}
                onChange={(e) => {
                  const [id, key] = e.target.value.split("~");
                  void update({ set: id, row: key });
                }}
              >
                {options.map((x) => (
                  <NativeSelectOption key={x.set.id + x.row.id} value={x.set.id + "~" + x.row.id}>
                    {x.row.label}
                    {!local && " / 默认区域"}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            )}
            <small>{sampleCount(row)}，取中位数</small>
          </div>
          {local ? (
            <LocalQuery {...picked} item={item} m={m} detail={detail.data} />
          ) : (
            <Experiment {...picked} item={item} m={m} detail={detail.data} />
          )}
          {!detail.data && <FileContent request={detail}>{() => null}</FileContent>}
          <div className="component-actions">
            <Button
              variant="link"
              aria-expanded={!!params.method}
              onClick={() => void update({ method: params.method ? undefined : 1 })}
            >
              测试方法 <ArrowUpRight data-icon="inline-end" />
            </Button>
            <Links path={run}>
              完整记录与下载 <ArrowUpRight />
            </Links>
          </div>
        </section>
      </div>
      <div className="component-notes">
        <EnvironmentButton set={set} row={row} />
        {params.env && <HardwarePanel set={set} row={row} />}
        {params.method && (
          <section className="local-method">
            <h2>测试方法</h2>
            <p>
              Minecraft {set.game} · {loaderName(set)} · {set.date}
            </p>
            <p>{item.method ?? set.method}</p>
            <a href={repo + "/blob/main/" + set.source}>
              实验记录 <ArrowUpRight />
            </a>
          </section>
        )}
        {detail.data && <MoreDetail {...picked} item={item} m={m} detail={detail.data} />}
      </div>
      <Related sets={sets} item={item} />
    </>
  );
}
export function ComponentPage({ id, sets }: { id: string; sets: Summary[] }) {
  const item = info.components.find((c) => c.id === id)!;
  const target = useTarget();
  const applicable = sets.filter((s) => s.game === target.game && s.loader === target.loader);
  const options = applicable
    .filter((s) => s.component === id || s.kind === "queries")
    .flatMap((set) =>
      set.rows
        .filter((row) => !item.queries || row.readings.some((m) => item.queries!.includes(m.id)))
        .map((row) => ({ set, row })),
    );
  return (
    <>
      <Crumbs
        items={[
          ["性能实测", "/bench/"],
          ["世界生成", "/bench/worldgen/?scene=components"],
          [item.title.replace(/优化$/, "")],
        ]}
      />
      <div className="mobile-nav">
        <ComponentNav selected={id} />
      </div>
      {options.length ? (
        <Selected sets={applicable} item={item} options={options} />
      ) : (
        <div className="notice">
          <h1>{item.title}</h1>
          <p>这个版本还没有组件实测。</p>
        </div>
      )}
    </>
  );
}
