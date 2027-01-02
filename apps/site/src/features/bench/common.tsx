import { ArrowUpRight } from "lucide-react";
import { Links } from "@/components/navigation";
import { amount, percent, workload } from "@results/metrics";
import type { Summary, SummaryRow, Reading } from "@results/model";
import { runPath } from "@/lib/content";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
export function host(env: Summary["environments"][string]) {
  return [
    env.cpu,
    env.memoryBytes ? env.memoryBytes / 2 ** 30 + " GiB" : null,
    env.os + " " + env.arch.toUpperCase(),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function changeColor(m: Reading) {
  if (!m.percent || m.id === "peak" || m.id === "count") return "";
  return m.percent > 0 === !!m.higherIsBetter ? "better" : "slower";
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
export function Rows({
  set,
  rows = set.rows,
  index = 0,
}: {
  set: Summary;
  rows?: SummaryRow[];
  index?: number;
}) {
  return (
    <Table className="results-table">
      <TableHeader>
        <TableRow>
          <TableHead>{set.pack ? "整合包" : "原有优化模组"}</TableHead>
          <TableHead>{set.comparison[0]}</TableHead>
          <TableHead>{set.comparison[1]}</TableHead>
          <TableHead>耗时变化</TableHead>
          <TableHead>加装后更快</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const m = row.readings[index];
          return (
            <TableRow key={row.id}>
              <TableCell>
                <Links path={runPath(set) + "?row=" + row.id + "&metric=" + m.id}>
                  {row.label} <ArrowUpRight />
                </Links>
              </TableCell>
              <TableCell>{amount(m.before, m.unit)}</TableCell>
              <TableCell>{amount(m.after, m.unit)}</TableCell>
              <TableCell>
                <Change m={m} />
              </TableCell>
              <TableCell>
                {m.lowerCount === undefined
                  ? row.count === 1
                    ? "单次实测"
                    : "—"
                  : m.lowerCount + " / " + row.count + " 轮"}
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
