import { lazy, Suspense, useState } from "react";
import { ArrowUpRight, Download } from "lucide-react";
import type { Detail, Reading, Summary, SummaryRow } from "@results/model";
import { compare } from "@results/metrics";
import { Links } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { packPath, repo, componentPath } from "@/lib/content";
import { asset } from "@/lib/site";
import { sampleValue, loaderName } from "./measure";
import { ReadingTable } from "./stages";
import worldgen from "../../../content/worldgen.json";
const Distribution = lazy(() => import("./distribution"));
export function Rounds({ set, detail, m }: { set: Summary; detail: Detail; m: Reading }) {
  const [open, setOpen] = useState(false);
  const { baseline, candidate } = detail.row;
  if (candidate.runs.length <= 1) return null;
  const rows = candidate.runs.map((r) => {
    const b = baseline?.runs.find((a) => a.pair === r.pair);
    return compare(
      { ...m, id: String(r.pair), label: "第 " + r.pair + " 轮" },
      b && sampleValue(b, m),
      sampleValue(r, m)!,
    );
  });
  const range = (values: number[]) =>
    [Math.min(...values), Math.max(...values)].map((n) => n.toFixed(3)).join("–") + " " + m.unit;
  return (
    <details className="rounds" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>各轮记录 · {m.label}</summary>
      {open && (
        <>
          <div className="round-layout">
            <Suspense fallback={null}>
              <Distribution values={rows} set={set} />
            </Suspense>
            <div>
              <ReadingTable list={rows} set={set} caption={m.label} />
              <p className="subtle">
                {rows.every((r) => r.before !== undefined) && (
                  <>
                    {set.comparison[0]} {range(rows.map((r) => r.before!))}，
                  </>
                )}
                {set.comparison[1]} {range(rows.map((r) => r.after))}
              </p>
            </div>
          </div>
          {set.kind === "queries" && <p className="subtle">{set.method}</p>}
        </>
      )}
    </details>
  );
}
export function Method({ set, row, detail }: { set: Summary; row: SummaryRow; detail: Detail }) {
  const src = detail.row;
  const tools = [
    ...new Set(
      [...(src.baseline?.runs ?? []), ...src.candidate.runs]
        .map((r) => r.toolRevision && r.toolRevision + (r.dirty ? "（含本地改动）" : ""))
        .filter(Boolean),
    ),
  ];
  const { input } = set;
  return (
    <section className="method">
      <details>
        <summary>测试方法与版本</summary>
        <p>{set.method}</p>
        {row.singleRunReason && <p>单次实测 · {row.singleRunReason}</p>}
        {set.kind === "generation" && (
          <p>
            中心 {input.side} × {input.side} 个区块，外围 {input.border} 圈。中心全部满足{" "}
            <code>isPositionTicking</code> 时记录就绪时间，外围也达到 <code>FULL</code>{" "}
            后结束这批计时。
          </p>
        )}
        <dl className="fact-list">
          <div>
            <dt>测试日期</dt>
            <dd>{set.date}</dd>
          </div>
          <div>
            <dt>服务端</dt>
            <dd>
              Minecraft {set.game} · {loaderName(set)}
            </dd>
          </div>
          {row.artifact && (
            <div>
              <dt>Tickstride</dt>
              <dd>
                <a href={repo + "/tree/" + row.artifact}>
                  {row.artifact} <ArrowUpRight />
                </a>{" "}
                · {set.implementation}
              </dd>
            </div>
          )}
          {tools.length > 0 && (
            <div>
              <dt>测试工具</dt>
              <dd>{tools.join("、")}</dd>
            </div>
          )}
          {input.seed && (
            <div>
              <dt>世界</dt>
              <dd>
                {input.world} · 种子 {input.seed}
              </dd>
            </div>
          )}
          <div>
            <dt>预热与测量</dt>
            <dd>
              {input.warmup} · {input.measurement === "queries" ? "局部查询" : input.measurement}
            </dd>
          </div>
          <div>
            <dt>启动顺序</dt>
            <dd>
              {src.order.join("、")}（A 为{set.comparison[0]}，B 为{set.comparison[1]}）
            </dd>
          </div>
          {[src.baseline, src.candidate].map(
            (side, i) =>
              side && (
                <div key={i}>
                  <dt>{set.comparison[i]}</dt>
                  <dd>
                    {side.settings.map((v) => (
                      <code key={v}>{v} </code>
                    ))}
                    {!side.settings.length && "默认配置"}
                  </dd>
                </div>
              ),
          )}
          {Object.keys(src.mods).length > 0 && (
            <div>
              <dt>上游模组与依赖</dt>
              <dd>
                {Object.entries(src.mods)
                  .filter(([key]) => key !== "c2me" || !src.mods.c2meforge)
                  .map(([k, v]) => (
                    <span key={k}>
                      {k === "c2meforge" ? "C2ME Forge" : k} {v}
                    </span>
                  ))}
              </dd>
            </div>
          )}
        </dl>
        <a href={repo + "/blob/main/" + set.source}>
          原始实验说明 <ArrowUpRight />
        </a>
      </details>
      <section className="proof">
        <h3>兼容性与验证</h3>
        <p>
          {row.verification.join(" · ")}
          {set.scenario === "sites" && " · 联机未测"}
        </p>
        {row.notes && <p>{row.notes}</p>}
        {set.pack && (
          <Links path={packPath(set.pack)}>
            整合包版本与模组 <ArrowUpRight />
          </Links>
        )}
      </section>
      {set.module === "worldgen" && (
        <section className="bench-links">
          {worldgen.components
            .filter((c) => (set.component ? c.id === set.component : !c.experimental))
            .map((c) => (
              <Links key={c.id} path={componentPath(c.id)}>
                {c.title}实测 <ArrowUpRight />
              </Links>
            ))}
        </section>
      )}
      <div className="downloads">
        {[
          [row.csvUrl, "汇总 CSV"],
          [row.runsUrl, "逐轮 CSV"],
          [set.jsonUrl, "完整数据 JSON"],
        ].map(([url, label]) => (
          <Button
            key={url}
            render={<a href={asset(url)} download />}
            nativeButton={false}
            variant="outline"
          >
            <Download data-icon="inline-start" />
            {label}
          </Button>
        ))}
      </div>
    </section>
  );
}
