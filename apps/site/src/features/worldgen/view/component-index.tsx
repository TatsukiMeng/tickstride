import { ArrowUpRight } from "lucide-react";
import type { Summary } from "@results/model";
import { Links } from "@/shared/view/navigation";
import { Badge } from "@/components/ui/badge";
import { asset } from "@/shared/model/url";
import { QueryOverview } from "./query-overview";
import { components } from "../model/components";
const positions = { surface: "top-[43%]", aquifer: "top-[72%]", columns: "top-[16%]" };

function ComponentLinks() {
  return (
    <div className="grid divide-y border-y">
      {components.map((c) => (
        <Links key={c.id} path={c.path} className="group grid gap-2 py-5 hover:no-underline">
          <strong className="text-[clamp(18px,1.55vw,24px)] text-foreground group-hover:text-primary">
            {c.title} <ArrowUpRight className="text-primary" />{" "}
            {c.experimental && <Badge variant="outline">实验</Badge>}
          </strong>
          <span className="text-base font-normal text-muted-foreground">{c.summary}</span>
        </Links>
      ))}
    </div>
  );
}
export function ComponentIndex() {
  return (
    <section className="grid items-center gap-(--gutter) min-[53.125rem]:grid-cols-[1fr_1.12fr]">
      <figure className="relative mx-auto w-full max-w-[620px]">
        <img
          className="w-full"
          src={asset("art/aquifer.svg")}
          alt="积雪、表土、岩层与地下水剖面"
          width="706"
          height="714"
        />
        {Object.entries(positions).map(([id, position]) => {
          const item = components.find((c) => c.id === id)!;
          return (
            <Links
              key={id}
              path={item.path}
              className={
                "absolute right-[4%] flex items-center gap-2 bg-foreground/95 px-3 py-1.5 text-background before:absolute before:right-full before:h-0.5 before:w-1/4 before:bg-background hover:bg-primary hover:no-underline " +
                position
              }
            >
              {item.title} <ArrowUpRight />
            </Links>
          );
        })}
      </figure>
      <ComponentLinks />
    </section>
  );
}
export function QueryLinks({ sets }: { sets: Summary[] }) {
  return sets.map((set) => <QueryOverview key={set.id} set={set} />);
}
