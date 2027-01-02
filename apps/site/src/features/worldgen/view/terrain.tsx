import { cn } from "cn";
import { Links } from "@/shared/view/navigation";
import { asset } from "@/shared/model/url";
import { components, type Component } from "../model/components";
import { AquiferOverlay, SurfaceOverlay } from "./layers";
import { MapOverlay } from "./map-overlay";

export function ComponentNav({ selected }: { selected: string }) {
  return (
    <nav
      aria-label="世界生成组件"
      className="flex flex-wrap justify-between gap-1 border-b text-[13px] sm:gap-4 sm:text-base min-[56.25rem]:justify-start min-[56.25rem]:border-0 min-[56.25rem]:pt-3 xl:gap-7 xl:text-lg"
    >
      {components.map((c) => (
        <Links
          key={c.id}
          path={c.path}
          aria-current={selected === c.id ? "page" : undefined}
          className={cn(
            "border-b-[3px] border-transparent py-1.5 text-muted-foreground hover:border-primary hover:text-primary hover:no-underline",
            selected === c.id && "border-primary font-semibold text-primary",
          )}
        >
          {c.shortTitle}
        </Links>
      ))}
    </nav>
  );
}
export function Terrain({
  item,
  metric,
  work,
}: {
  item: Component;
  metric: string;
  work?: string;
}) {
  return (
    <div className="mx-auto w-full min-w-0 max-[56.25rem]:max-w-[600px]">
      <figure className="relative isolate text-[clamp(12px,2.4vw,16px)] leading-normal font-semibold min-[56.25rem]:text-[clamp(13px,1.12vw,18px)]">
        <img
          src={asset("art/" + item.illustration + ".svg")}
          className="h-auto w-full"
          alt={item.stageCaption}
          width="706"
          height="714"
        />
        {item.id === "aquifer" ? (
          <AquiferOverlay />
        ) : item.id === "surface" ? (
          <SurfaceOverlay />
        ) : (
          <MapOverlay id={item.id} metric={metric} />
        )}
        <figcaption className="absolute top-[3.7%] left-[4%] bg-background px-3 py-1">
          {item.stageCaption}
        </figcaption>
        {work && (
          <span className="absolute bottom-[5%] left-[4%] max-w-[92%] bg-foreground/95 px-3 py-2 font-medium text-background">
            {work}
          </span>
        )}
      </figure>
      <div className="max-[56.25rem]:hidden">
        <ComponentNav selected={item.id} />
      </div>
    </div>
  );
}
