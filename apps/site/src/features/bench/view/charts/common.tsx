import { ArrowUpRight } from "lucide-react";
import type { Reading, Summary } from "@results/model";
import { amount, percent, workload } from "@results/metrics";
import { Links } from "@/shared/view/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { runPath } from "@/shared/model/content";
import { withParams } from "@/shared/model/url";
import { changeDirection, roundCount } from "../../model/measure";

export function changeColor(m: Reading) {
  return { better: "text-primary", worse: "text-destructive", "": "" }[changeDirection(m)];
}
export function Change({ m }: { m: Reading }) {
  return (
    <span className={changeColor(m)}>
      {m.percent === undefined && m.difference !== undefined
        ? (m.difference > 0 ? "+" : "") + amount(m.difference, m.unit)
        : percent(m.percent)}
    </span>
  );
}

const rowStyle =
  "max-sm:grid max-sm:grid-cols-[1fr_1fr_1fr_auto] max-sm:gap-x-1 max-sm:gap-y-2 max-sm:py-3";
const cellStyle = "h-auto p-0 text-left whitespace-normal sm:px-3 sm:py-3.5 sm:text-right";
export function Rows({ set }: { set: Summary }) {
  return (
    <Table className="w-full text-[13px] leading-normal sm:text-[clamp(15px,1.16vw,18px)]">
      <TableHeader>
        <TableRow className={rowStyle + " text-[.91em] [&>th]:text-muted-foreground"}>
          <TableHead className="pl-0 max-sm:hidden">
            {set.pack ? "整合包" : "原有优化模组"}
          </TableHead>
          <TableHead className={cellStyle}>{set.comparison[0]}</TableHead>
          <TableHead className={cellStyle}>
            <span className="sm:hidden">加装后</span>
            <span className="hidden sm:inline">{set.comparison[1]}</span>
          </TableHead>
          <TableHead className={cellStyle}>耗时变化</TableHead>
          <TableHead className="h-auto p-0 text-right sm:pl-3">
            <span className="sm:hidden">更快轮数</span>
            <span className="hidden sm:inline">加装后更快</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {set.rows.map((row) => {
          const m = row.readings[0];
          return (
            <TableRow key={row.id} className={rowStyle}>
              <TableCell className="p-0 text-left whitespace-normal max-sm:col-span-full max-sm:text-[15px] sm:py-3.5 sm:pr-3">
                <Links
                  className="inline-flex max-w-full items-center gap-1 text-foreground hover:text-primary"
                  path={withParams(runPath(set), { row: row.id, metric: m.id })}
                >
                  <span>{row.label}</span>
                  <ArrowUpRight className="shrink-0 text-primary" />
                </Links>
              </TableCell>
              <TableCell className={cellStyle}>{amount(m.before, m.unit)}</TableCell>
              <TableCell className={cellStyle}>{amount(m.after, m.unit)}</TableCell>
              <TableCell className={cellStyle + " font-semibold"}>
                <Change m={m} />
              </TableCell>
              <TableCell className="p-0 text-right text-muted-foreground sm:pl-3">
                {roundCount(m, row)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function TotalTitle({ set }: { set: Summary }) {
  return <>{workload(set).total} 个新区块的生成耗时</>;
}
