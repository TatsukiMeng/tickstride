import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/shared/view/navigation";
import { Note } from "@/shared/view/layout";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { usePacks } from "../viewmodel/use-pack";

export function Packs() {
  const { target, groups } = usePacks();
  return (
    <>
      <Crumbs items={[["整合包"]]} />
      <h1>整合包实测</h1>
      <Note>
        Minecraft {target.game} · {target.name}
      </Note>
      <div className="mt-9 grid divide-y border-y">
        {groups.map(({ path, title, environment, scenarios }) => (
          <Links
            key={path}
            path={path}
            className="flex flex-wrap items-center justify-between gap-3 py-6 text-foreground hover:text-primary hover:no-underline"
          >
            <div>
              <h2>
                {title} <ArrowUpRight className="text-primary" />
              </h2>
              <Note>{environment}</Note>
            </div>
            <strong>{scenarios.join("、")}</strong>
          </Links>
        ))}
      </div>
      {!groups.length && (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>这个版本还没有整合包实测。</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
}
