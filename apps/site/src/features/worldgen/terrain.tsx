import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Links } from "@/components/navigation";
import { componentPath } from "@/lib/content";
import { asset } from "@/lib/site";
import info from "../../../content/worldgen.json";

export type Component = (typeof info.components)[number];
const layers = [
  ["积雪", "从列顶向下扫描，群系和水面位置决定表层材料。"],
  ["表土", "进入石层时向下找到首个非石方块，用上下两侧的深度判断土层厚度。"],
  ["岩层", "低于预估地表时，可按高度确定一部分深层方块的材料。"],
];
export function ComponentNav({ selected }: { selected: string }) {
  return (
    <nav aria-label="世界生成组件" className="component-nav">
      {info.components.map((c) => (
        <Links
          path={componentPath(c.id)}
          className={selected === c.id ? "current" : undefined}
          key={c.id}
        >
          {c.title.replace(/优化$/, "")}
        </Links>
      ))}
    </nav>
  );
}
function AquiferOverlay() {
  const [on, set] = useState(true);
  return (
    <>
      <svg viewBox="0 0 706 714" aria-hidden>
        <g strokeDasharray="7 6" strokeWidth="2">
          <path stroke="#1b3b54" d="M0 168H528" />
          <path stroke="#fffdf4" d="M0 211H530" />
        </g>
        <path d="M469 168h9v43h-9" strokeWidth={2} stroke="#fffaf0" fill="none" />
        {on && (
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
      <span className="mark bound">水位上界</span>
      <span className="mark start">跳过判定的起点</span>
      <span className="mark five">5 格</span>
      <span className="water-label">地下水</span>
      <Button aria-pressed={on} onClick={() => set(!on)} className="air-control" variant="ghost">
        {on ? "隐藏空气采样点" : "显示空气采样点"}
      </Button>
      <Links path={componentPath("surface")} className="rock-link">
        地表规则 <ArrowUpRight />
      </Links>
    </>
  );
}
function SurfaceOverlay() {
  const [active, select] = useState(0);
  return (
    <>
      <svg viewBox="0 0 706 714" aria-hidden>
        <path
          fill="none"
          d={
            ["M125 293h70v28h62v14h140v-14h42", "M145 366h70v28h56v14h158v-14h43", "M150 477h342"][
              active
            ]
          }
          stroke="#fff8dc"
          strokeDasharray="7 4"
          strokeWidth={4}
        />
      </svg>
      {layers.map(([name], i) => (
        <Button
          key={name}
          className={"layer-button layer-" + i}
          variant="ghost"
          aria-pressed={i === active}
          onClick={() => select(i)}
        >
          {name}
        </Button>
      ))}
      <div className="layer-description" aria-live="polite">
        {layers[active][1]}
      </div>
    </>
  );
}
function MapOverlay({ id, metric }: { id: string; metric: string }) {
  const columns = id === "columns";
  const block = id === "blocks";
  const dense = metric === "adjacent" || metric === "continuous";
  const repeat = metric === "repeated";
  const spread = metric === "sparse" || metric === "scattered";
  const pins = spread
    ? Array.from({ length: 30 }, (_, i) => [80 + ((i * 137) % 554), 130 + ((i * i * 39) % 438)])
    : repeat
      ? [
          [226, 216],
          [396, 216],
          [226, 326],
          [396, 326],
        ]
      : [];
  return (
    <svg className="query-grid" viewBox="0 0 706 714" aria-hidden>
      <defs>
        <pattern id="cells" width="25" height="25" patternUnits="userSpaceOnUse" x="153" y="157">
          <path d="M0 25V0H25" stroke="#1f435c" strokeOpacity=".5" fill="none" strokeWidth="2" />
        </pattern>
        <pattern id="dots" width="25" height="25" patternUnits="userSpaceOnUse" x="153" y="157">
          <rect
            x="9"
            y="9"
            width="7"
            height="7"
            fill="#fdf5dc"
            stroke="#174673"
            strokeWidth="1.5"
          />
        </pattern>
      </defs>
      {block ? (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const active = metric === "across" ? i !== 4 : i === 4;
            return (
              <g
                key={i}
                transform={`translate(${53 + (i % 3) * 200},${57 + Math.floor(i / 3) * 200})`}
              >
                <rect
                  width="200"
                  height="200"
                  stroke="#ccdeee"
                  strokeWidth="2"
                  fill={active ? "#1574aa88" : "url(#cells)"}
                />
                {active &&
                  Array.from({ length: 8 }, (_, j) => (
                    <rect
                      key={j}
                      x={95}
                      y={18 + j * 21}
                      width="18"
                      height="18"
                      fill={metric === "write" && j % 2 ? "#75d4e6" : "#fff6dc"}
                    />
                  ))}
              </g>
            );
          })}
        </g>
      ) : (
        <>
          {columns && (
            <>
              <rect
                x="153"
                y="157"
                width="400"
                height="400"
                stroke="#235784"
                strokeWidth="3"
                fill="url(#cells)"
              />
              <rect
                x="226"
                y="216"
                width="170"
                height="110"
                stroke="#fff9ee"
                strokeWidth="5"
                fill="none"
              />
            </>
          )}
          {(dense || metric === "range") && (
            <rect
              x="153"
              y="157"
              width="400"
              height="400"
              fill="url(#dots)"
              stroke="#133e68"
              strokeWidth="3"
            />
          )}
          {pins.map(([x, y], i) => (
            <g key={i}>
              <rect
                x={x - 6}
                y={y - 6}
                width="13"
                height="13"
                fill="#fff6d0"
                stroke="#13568f"
                strokeWidth="3"
              />
              {repeat && (
                <rect
                  x={x - 14}
                  y={y - 14}
                  width="29"
                  height="29"
                  stroke="#173e58"
                  strokeWidth="3"
                  fill="none"
                />
              )}
            </g>
          ))}
          {metric === "range" && (
            <path
              d="M108 357H598M353 112V602"
              stroke="#f6f9fd"
              strokeWidth="3"
              strokeDasharray="8 5"
            />
          )}
        </>
      )}
    </svg>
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
    <div className="terrain-col">
      <figure className={"terrain " + item.id}>
        <img
          src={asset("art/" + item.illustration + ".svg")}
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
        <figcaption>{item.stageCaption}</figcaption>
        {work && <span className="map-work">{work}</span>}
      </figure>
      <ComponentNav selected={item.id} />
    </div>
  );
}
