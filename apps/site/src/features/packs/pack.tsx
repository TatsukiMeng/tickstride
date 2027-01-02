import { lazy, Suspense, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/components/navigation";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { articlePath, runPath } from "@/lib/content";
import { asset, targets, useFile, useFilters, withParams } from "@/lib/site";
import type { Detail, Summary } from "@results/model";
import { TotalTitle } from "@/features/bench/common";
import { HardwarePanel } from "@/features/bench/hardware";
import { EnvironmentButton } from "@/features/bench/environment-button";
import { FileContent } from "@/features/bench/file";
import { Areas } from "@/features/bench/stages";
import { MetricPicker, Overview } from "@/features/bench/plots";
import { metricFor, packName, loaderName } from "@/features/bench/measure";
const ModList = lazy(() => import("./mod-list"));
export function Pack({ sets }: { sets: Summary[] }) {
  const { params, update } = useFilters();
  const set = sets.find((s) => s.id === params.set) ?? sets[0];
  const row = set.rows.find((r) => r.id === params.row) ?? set.rows[0];
  const m = metricFor(row, params.metric);
  const detail = useFile<Detail>(row.detailUrl);
  const target = targets.find(
    (t) => t.game === set.game && t.loader === set.loader && t.build === row.artifact,
  );
  const [expanded, expand] = useState(false);
  const run = withParams(runPath(set), { row: row.id, metric: m.id, batch: params.batch });
  return (
    <>
      <Crumbs items={[["整合包", "/packs/"], [packName(set)]]} />
      <div className="pack-layout">
        <div>
          <h1>{packName(set)}</h1>
          <p className="subtle">
            Minecraft {set.game} · {loaderName(set)} · Tickstride {row.artifact} · {set.date}
          </p>
          <EnvironmentButton set={set} row={row} />
          {sets.length > 1 && (
            <NativeSelect
              aria-label="已测场景"
              value={set.id}
              onChange={(e) =>
                void update({
                  set: e.target.value,
                  row: undefined,
                  batch: undefined,
                })
              }
            >
              {sets.map((s) => (
                <NativeSelectOption key={s.id} value={s.id}>
                  {s.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
          <h2>{set.kind === "generation" ? <TotalTitle set={set} /> : set.title}</h2>
          <MetricPicker
            set={set}
            m={m}
            values={row.readings}
            onChange={(metric) => void update({ metric })}
          />
          <Overview set={set} row={row} m={m} />
          <FileContent request={detail}>
            {(data) => set.input.areas && <Areas set={set} detail={data} metric={m} />}
          </FileContent>
          <Links path={run}>
            生成阶段与完整数据 <ArrowUpRight />
          </Links>
        </div>
        <div>
          {params.env ? (
            <HardwarePanel set={set} row={row} />
          ) : (
            <img width={850} height={400} src={asset("art/overworld.svg")} alt="雪林村庄示意" />
          )}
          <section className="pack-guide">
            <h2>服务端安装</h2>
            <p>
              保留原包中的 {row.optimizers.join("、")}。将 Tickstride 放入服务端的{" "}
              <code>mods/</code> 目录，重启服务器。
            </p>
            {target && (
              <Links path={articlePath(target, "guide/install")}>
                安装与版本确认 <ArrowUpRight />
              </Links>
            )}
            <h3>验证记录</h3>
            <p>{row.notes}</p>
            <p className="subtle">{row.verification.join(" · ")} · 联机未测</p>
            <details open={expanded} onToggle={(e) => expand(e.currentTarget.open)}>
              <summary>查看模组清单</summary>
              {expanded && detail.data && (
                <Suspense fallback="正在读取模组清单…">
                  <ModList url={detail.data.modsUrl} mods={detail.data.row.mods} />
                </Suspense>
              )}
            </details>
          </section>
        </div>
      </div>
    </>
  );
}
