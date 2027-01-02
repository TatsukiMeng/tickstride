import type { Summary } from "@results/model";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Crumbs, Links } from "@/shared/view/navigation";
import { Note } from "@/shared/view/layout";
import { ComponentIndex, QueryLinks } from "@/features/worldgen/view/component-index";
import { useModule } from "../viewmodel/use-module";
import { Combinations } from "./combinations/list";

export function BenchPage({ sets }: { sets: Summary[] }) {
  const vm = useModule(sets);
  return (
    <>
      <Crumbs items={[["性能实测", "/bench/"], [vm.title]]} />
      <section className="flex items-center justify-between gap-5 overflow-hidden">
        <div>
          <h1>{vm.title}</h1>
          <Note>
            Minecraft {vm.target.game} · {vm.target.name}
          </Note>
        </div>
        {vm.modules.length > 1 && (
          <nav className="flex gap-4">
            {vm.modules.map((m) => (
              <Links key={m.path} path={m.path}>
                {m.title}
              </Links>
            ))}
          </nav>
        )}
        {vm.art && (
          <img
            className="h-[90px] w-[47%] object-cover object-[52%_53%] sm:h-[115px] sm:w-[58%] lg:h-[145px]"
            src={vm.art}
            width={850}
            height={400}
            alt=""
          />
        )}
      </section>
      {vm.active ? (
        <Tabs className="mt-6" value={vm.tab} onValueChange={vm.select}>
          <TabsList
            variant="line"
            aria-label="实测场景"
            className="max-sm:justify-between max-sm:gap-x-2"
          >
            {vm.options.map((o) => (
              <TabsTrigger key={o.id} value={o.id}>
                {o.title}
              </TabsTrigger>
            ))}
            {vm.worldgen && <TabsTrigger value="components">按组件查看</TabsTrigger>}
          </TabsList>
          <TabsContent className="pt-6 text-base" value={vm.active}>
            {vm.worldgen && vm.groups[0].kind === "queries" ? (
              <QueryLinks sets={vm.groups} />
            ) : (
              <Combinations sets={vm.groups} />
            )}
          </TabsContent>
          {vm.worldgen && (
            <TabsContent value="components" className="pt-6">
              <ComponentIndex />
            </TabsContent>
          )}
        </Tabs>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>这个版本还没有实测记录。</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
    </>
  );
}
