import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/components/navigation";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useFilters, directory, useTarget, asset } from "@/lib/site";
import { componentPath, runPath } from "@/lib/content";
import type { Summary } from "@results/model";
import { moduleName } from "./measure";
import { Combinations } from "./list";
import info from "../../../content/worldgen.json";

export function BenchPage({ sets }: { sets: Summary[] }) {
  const { params, update } = useFilters();
  const target = useTarget();
  const module = sets[0].module;
  const modules = [...new Set(directory.map((s) => s.module))];
  const matches = sets.filter((s) => s.game === target.game && s.loader === target.loader);
  const scenarios = [...new Set(matches.map((s) => s.scenario))];
  const main =
    matches.find((s) => s.artifactType === "mod" && s.kind === "generation" && !s.pack) ??
    matches[0];
  const active = scenarios.find((s) => s === params.scene) ?? main?.scenario;
  const groups = matches
    .filter((s) => s.scenario === active)
    .toSorted((a, b) => Number(!!a.pack) - Number(!!b.pack));
  const title = moduleName(module);
  return (
    <>
      <Crumbs items={[["性能实测", "/bench/"], [title]]} />
      <section className="bench-title">
        <div>
          <h1>{title}</h1>
          <p className="subtle">
            Minecraft {target.game} · {target.name}
          </p>
        </div>
        {modules.length > 1 && (
          <nav>
            {modules.map((id) => (
              <Links key={id} path={"/bench/" + id + "/"}>
                {moduleName(id)}
              </Links>
            ))}
          </nav>
        )}
        {module === "worldgen" && (
          <img src={asset("art/overworld.svg")} width={850} height={400} alt="" />
        )}
      </section>
      {main ? (
        <Tabs
          className="module-tabs"
          value={params.scene === "components" ? "components" : active}
          onValueChange={(v) => void update({ scene: String(v), metric: undefined })}
        >
          <TabsList variant="line" aria-label="实测场景">
            {[main.scenario, ...scenarios.filter((s) => s !== main.scenario)].map((s) => {
              const entry =
                matches.find((v) => v.scenario === s && !v.pack) ??
                matches.find((v) => v.scenario === s)!;
              return (
                <TabsTrigger key={s} value={s}>
                  {entry.kind === "queries"
                    ? "局部查询"
                    : entry.artifactType === "experiment"
                      ? entry.title.split(" · ")[0].replace("规则", "") + "实验"
                      : entry.title}
                </TabsTrigger>
              );
            })}
            {module === "worldgen" && <TabsTrigger value="components">按组件查看</TabsTrigger>}
          </TabsList>
          <TabsContent value={active}>
            {groups[0]?.kind === "queries" ? (
              <section className="query-links">
                <h2>{groups[0].title}</h2>
                {info.components
                  .filter((c) => c.queries)
                  .map((c) => (
                    <Links path={componentPath(c.id)} key={c.id}>
                      <strong>
                        {c.title} <ArrowUpRight />
                      </strong>
                      <span>{c.summary}</span>
                    </Links>
                  ))}
                {groups.map((s) => (
                  <Links path={runPath(s)} key={s.id}>
                    查看全部 {s.rows[0].readings.length} 项查询 <ArrowUpRight />
                  </Links>
                ))}
              </section>
            ) : (
              <Combinations sets={groups} />
            )}
          </TabsContent>
          <TabsContent value="components">
            <section className="component-index">
              <figure>
                <img
                  src={asset("art/aquifer.svg")}
                  alt="积雪、表土、岩层与地下水剖面"
                  width="706"
                  height="714"
                />
                {["surface", "aquifer", "columns"].map((id) => (
                  <Links path={componentPath(id)} className={"layer-jump " + id} key={id}>
                    {info.components.find((c) => c.id === id)!.title} <ArrowUpRight />
                  </Links>
                ))}
              </figure>
              <div className="query-links">
                {info.components.map((c) => (
                  <Links key={c.id} path={componentPath(c.id)}>
                    <strong>
                      {c.title} <ArrowUpRight />
                      {c.experimental && <small>实验</small>}
                    </strong>
                    <span>{c.summary}</span>
                  </Links>
                ))}
              </div>
            </section>
          </TabsContent>
        </Tabs>
      ) : (
        <p>这个版本还没有实测记录。</p>
      )}
    </>
  );
}
