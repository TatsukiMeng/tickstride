import { useState } from "react";

const layers = [
  ["积雪", "从列顶向下扫描，群系和水面位置决定表层材料。"],
  ["表土", "进入石层时向下找到首个非石方块，用上下两侧的深度判断土层厚度。"],
  ["岩层", "低于预估地表时，可按高度确定一部分深层方块的材料。"],
];

export function useSurface() {
  const [active, set] = useState(0);
  const paths = [
    "M125 293h70v28h62v14h140v-14h42",
    "M145 366h70v28h56v14h158v-14h43",
    "M150 477h342",
  ];
  return {
    layers,
    active: String(active),
    description: layers[active][1],
    path: paths[active],
    select: (values: unknown[]) => {
      if (values.length) set(Number(values[0]));
    },
  };
}
export function useAir() {
  const [visible, set] = useState(true);
  return { visible, set, label: visible ? "隐藏空气采样点" : "显示空气采样点" };
}

export function mapOverlay(id: string, metric: string) {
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
  return { columns, block, dense, repeat, pins };
}
