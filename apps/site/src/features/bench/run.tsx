import { EnvironmentButton } from "./environment-button";
import { Crumbs, Links } from "@/components/navigation";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { runPath } from "@/lib/content";
import { useFilters, useFile, withParams } from "@/lib/site";
import type { Summary, SummaryRow, Detail } from "@results/model";
import { workload } from "@results/metrics";
import { TotalTitle } from "./common";
import { moduleName, metricFor, loaderName } from "./measure";
import { HardwarePanel } from "./hardware";
import { Method, Rounds } from "./record";
import { MetricPicker, Overview } from "./plots";
import { Breakdown, ReadingTable } from "./stages";
import { FileContent } from "./file";
import { Combinations } from "./list";

function SingleRun({ set, row }: { set: Summary; row: SummaryRow }) {
  const { params, update } = useFilters();
  const m = metricFor(row, params.metric);
  const generation = set.kind === "generation";
  const detail = useFile<Detail>(row.detailUrl);
  const title = generation ? <TotalTitle set={set} /> : set.title;
  const main = (
    <>
      <h1>{title}</h1>
      <div className="row-choice">
        {set.rows.length > 1 ? (
          <>
            <strong className="single-title">{row.label}</strong>
            <NativeSelect
              aria-label="选择模组组合"
              value={row.id}
              onChange={(e) => void update({ row: e.target.value })}
            >
              {set.rows.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {r.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </>
        ) : (
          <h2>{row.label}</h2>
        )}
      </div>
      <EnvironmentButton set={set} row={row} />
    </>
  );
  return (
    <div className={params.env ? "run-layout with-hardware" : "run-layout"}>
      <div className="run-main">
        {main}
        <MetricPicker
          set={set}
          values={row.readings}
          m={m}
          label={generation ? "计时终点" : "测试项目"}
          onChange={(v) => void update({ metric: v })}
        />
        <Overview set={set} row={row} m={m} />
        <FileContent request={detail}>
          {(data) => (
            <>
              {generation ? (
                <Breakdown set={set} detail={data} metric={m} />
              ) : (
                <ReadingTable set={set} list={row.readings} caption="测试项目" />
              )}
              <Rounds set={set} detail={data} m={m} />
              <Method set={set} row={row} detail={data} />
            </>
          )}
        </FileContent>
      </div>
      {params.env ? (
        <HardwarePanel set={set} row={row} />
      ) : (
        <aside className="run-memo">
          <h3>测试条件</h3>
          <p>
            Minecraft {set.game} · {loaderName(set)}
          </p>
          <p>
            {set.date}
            {row.artifact && " · Tickstride " + row.artifact}
          </p>
          {generation && (
            <p>
              {set.input.areas!.length} 个区域各生成 {workload(set).perArea} 个区块，中心{" "}
              {set.input.side} × {set.input.side} 个。
            </p>
          )}
          {set.artifactType === "experiment" && <p className="slower">仅供实验 · 正式版无此选项</p>}
        </aside>
      )}
    </div>
  );
}
export function RunPage({ set }: { set: Summary }) {
  const { params } = useFilters();
  const row = params.row
    ? set.rows.find((r) => r.id === params.row)
    : set.rows.length === 1 && !set.failures?.length
      ? set.rows[0]
      : undefined;
  const list = {
    ...params,
    row: undefined,
    env: undefined,
    ref: undefined,
    batch: undefined,
    stage: undefined,
    stat: undefined,
    view: undefined,
    compare: undefined,
    otherRow: undefined,
  };
  const back = withParams(runPath(set), list);
  const module = withParams("/bench/" + set.module + "/", list);
  return (
    <>
      <Crumbs
        items={[
          ["性能实测", "/bench/"],
          [moduleName(set.module), module],
          [set.title, row && set.rows.length > 1 ? back : undefined],
        ]}
      />
      {params.row && !row ? (
        <div className="notice">
          <h2>找不到这套组合</h2>
          <Links path={back}>查看全部组合</Links>
        </div>
      ) : row ? (
        <SingleRun set={set} row={row} />
      ) : (
        <Combinations sets={[set]} />
      )}
    </>
  );
}
