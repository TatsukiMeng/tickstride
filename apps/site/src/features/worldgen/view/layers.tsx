import { ArrowUpRight } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Links } from "@/shared/view/navigation";
import { componentPath } from "@/shared/model/content";
import { useAir, useSurface } from "../viewmodel/terrain";
import styles from "./layers.module.css";

export function AquiferOverlay() {
  const { visible, set, label } = useAir();
  return (
    <>
      <svg
        className="pointer-events-none absolute inset-0 size-full"
        viewBox="0 0 706 714"
        aria-hidden
      >
        <g strokeDasharray="7 6" strokeWidth="2">
          <path stroke="#1b3b54" d="M0 168H528" />
          <path stroke="#fffdf4" d="M0 211H530" />
        </g>
        <path d="M469 168h9v43h-9" strokeWidth={2} stroke="#fffaf0" fill="none" />
        {visible && (
          <g fill="#fffdf4">
            {Array.from({ length: 39 }, (_, i) => (
              <rect
                x={155 + (i % 13) * 29}
                y={76 + Math.floor(i / 13) * 25}
                width={6}
                height={6}
                key={i}
              />
            ))}
          </g>
        )}
        <path d="M348 538v17" strokeWidth={2} stroke="#cfedfa" />
        <path d="M345 551h6v6h-6z" fill="#effaff" />
      </svg>
      <span className={styles.bound}>水位上界</span>
      <span className={styles.start}>跳过判定的起点</span>
      <span className={styles.five}>5 格</span>
      <span className="absolute top-[70%] left-[49.3%] -translate-x-1/2 text-[1.12em] text-background">
        地下水
      </span>
      <Toggle
        aria-label={label}
        pressed={visible}
        onPressedChange={set}
        className="absolute bottom-[3.7%] left-[4%] rounded-none bg-foreground/85 text-background hover:bg-primary hover:text-background aria-pressed:bg-foreground/85"
      >
        {label}
      </Toggle>
      <Links
        path={componentPath("surface")}
        className="absolute right-[4%] bottom-[3.7%] flex h-9 items-center gap-1.5 bg-foreground/85 px-3 text-sm text-background hover:bg-primary hover:no-underline"
      >
        地表规则 <ArrowUpRight />
      </Links>
    </>
  );
}
export function SurfaceOverlay() {
  const { active, select, path, layers, description } = useSurface();
  return (
    <>
      <svg
        className="pointer-events-none absolute inset-0 size-full"
        viewBox="0 0 706 714"
        aria-hidden
      >
        <path fill="none" d={path} stroke="#fff8dc" strokeDasharray="7 4" strokeWidth={4} />
      </svg>
      <ToggleGroup aria-label="地表层次" value={[active]} onValueChange={select}>
        {layers.map(([name], i) => (
          <ToggleGroupItem key={name} className={styles.layer} value={String(i)} data-layer={i}>
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div
        className="absolute bottom-[5%] left-[4%] min-h-[4em] max-w-[92%] bg-foreground/95 px-3 py-2 font-medium text-background"
        aria-live="polite"
      >
        {description}
      </div>
    </>
  );
}
