import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/components/navigation";
import { directory, useTarget } from "@/lib/site";
import { packPath } from "@/lib/content";
import { loaderName, packName } from "@/features/bench/measure";

export const Route = createFileRoute("/packs/")({
  head: () => ({ meta: [{ title: "整合包 · Tickstride" }] }),
  component: Packs,
});
function Packs() {
  const target = useTarget();
  const sets = directory.filter(
    (s) => s.pack && s.game === target.game && s.loader === target.loader,
  );
  const packs = [...new Map(sets.map((s) => [packPath(s.pack!), s])).entries()];
  return (
    <>
      <Crumbs items={[["整合包"]]} />
      <h1>整合包实测</h1>
      <p className="subtle">
        Minecraft {target.game} · {target.name}
      </p>
      <div className="pack-index">
        {packs.map(([path, set]) => (
          <Links key={path} path={path}>
            <div>
              <h2>
                {packName(set)} <ArrowUpRight />
              </h2>
              <p>
                {loaderName(set)} · {set.environments[0].cpu}
              </p>
            </div>
            <strong>
              {sets
                .filter((s) => packPath(s.pack!) === path)
                .map((s) => s.title.split(" · ").at(-1))
                .join("、")}
            </strong>
          </Links>
        ))}
      </div>
      {!packs.length && <p className="notice">这个版本还没有整合包实测。</p>}
    </>
  );
}
