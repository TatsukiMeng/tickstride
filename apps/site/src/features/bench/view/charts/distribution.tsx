import { useId } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { Reading, Summary } from "@results/model";
export default function Distribution({ set, values }: { set: Summary; values: Reading[] }) {
  const pattern = "original-" + useId();
  const config = {
    before: { label: set.comparison[0], color: "var(--baseline)" },
    after: { label: set.comparison[1], color: "var(--blue)" },
  };
  return (
    <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
      <BarChart
        accessibilityLayer
        data={values}
        margin={{ top: 10, right: 8, bottom: 4, left: 0 }}
        barGap={6}
      >
        <defs>
          <pattern
            id={pattern}
            patternUnits="userSpaceOnUse"
            width={6}
            height={6}
            patternTransform="rotate(45)"
          >
            <rect width={6} height={6} fill="var(--hatch)" />
            <rect width={1.5} height={6} fill="var(--color-before)" />
          </pattern>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--rule)" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} />
        <YAxis
          domain={[0, "auto"]}
          axisLine={false}
          tickLine={false}
          width={65}
          unit={values[0].unit}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v, name) => (
                <span>
                  {config[name as keyof typeof config]?.label}　{Number(v).toFixed(3)}{" "}
                  {values[0].unit}
                </span>
              )}
            />
          }
        />
        {Object.keys(config).map((k) => (
          <Bar
            key={k}
            dataKey={k}
            fill={k === "before" ? "url(#" + pattern + ")" : "var(--color-after)"}
            stroke={"var(--color-" + k + ")"}
            maxBarSize={34}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
