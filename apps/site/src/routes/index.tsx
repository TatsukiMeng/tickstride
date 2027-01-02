import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BookOpen } from "lucide-react";
import { Links } from "@/components/navigation";
import { Button } from "@/components/ui/button";
import { Rows, TotalTitle, host } from "@/features/bench/common";
import { loaderName } from "@/features/bench/measure";
import { articlePath, packPath, resolveArticle } from "@/lib/content";
import { asset, articles, useTarget, directory } from "@/lib/site";
import type { Summary } from "@results/model";
import { amount, percent, workload } from "@results/metrics";
import data from "@data/home.json";
import home from "../../content/home.json";

export const Route = createFileRoute("/")({ component: Home });
function Home() {
  const target = useTarget();
  const picks = (data as unknown as Summary[]).filter(
    (s) => s.game === target.game && s.loader === target.loader,
  );
  const sets = picks.filter((s) => !s.pack),
    packs = picks.filter((s) => s.pack);
  const total = directory
    .filter(
      (s) =>
        s.game === target.game &&
        s.loader === target.loader &&
        s.scenario === sets[0]?.scenario &&
        s.artifactType === "mod",
    )
    .reduce((n, s) => n + s.count, 0);
  const shown = picks.reduce((n, s) => n + s.rows.length, 0);
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <h1>Tickstride</h1>
          <h2>{home.headline}</h2>
          <p>{home.intro}</p>
          <div className="hero-cta">
            <Button
              size="lg"
              nativeButton={false}
              render={<Link to={articlePath(target, "guide/install")} />}
            >
              <BookOpen data-icon="inline-start" />
              安装指南
            </Button>
            <Links path="/bench/worldgen/">
              查看实测 <ArrowRight />
            </Links>
          </div>
        </div>
        <img src={asset("art/overworld.svg")} alt="雪山脚下的村庄与河谷" width="850" height="400" />
      </section>
      {sets.map((set) => (
        <section className="home-results" key={set.id}>
          <div className="section-title">
            <h2>
              <TotalTitle set={set} />
            </h2>
            <Links path={"/bench/" + set.module + "/"}>
              按模组查找 <ArrowUpRight />
            </Links>
          </div>
          <p className="subtle">
            Minecraft {set.game} · {loaderName(set)} · Tickstride {set.rows[0].artifact} ·{" "}
            {host(Object.values(set.environments)[0])}
          </p>
          <p className="measure-note">
            {set.input.areas!.length} 个区域各生成 {workload(set).perArea} 个区块。每组加装前后各测{" "}
            {set.rows[0].count} 次，取四区总耗时的平均值。
          </p>
          <Rows set={set} />
          {packs
            .filter((p) => p.scenario === set.scenario)
            .map((pack) => {
              const r = pack.rows[0],
                m = r.readings[0];
              return (
                <div key={pack.id} className="pack-note">
                  <Links path={packPath(pack.pack!)}>
                    {r.label} <ArrowUpRight />
                  </Links>
                  <span>
                    原包 {amount(m.before, m.unit)}，加装后 {amount(m.after, m.unit)}（
                    {percent(m.percent)}）
                  </span>
                </div>
              );
            })}
          {shown < total && (
            <p className="subtle">
              精选 {shown} / {total} 组 ·{" "}
              <Links path={"/bench/" + set.module + "/"}>全部实测</Links>
            </p>
          )}
        </section>
      ))}
      <section className="settings-list">
        <h2>常用设置</h2>
        {articles
          .filter((p) => p.id && resolveArticle(p, target))
          .map((p) => (
            <Links key={p.id} path={articlePath(target, p.slug)}>
              <strong>{p.title}</strong>
              <span>{p.description}</span>
              <ArrowRight />
            </Links>
          ))}
      </section>
    </>
  );
}
