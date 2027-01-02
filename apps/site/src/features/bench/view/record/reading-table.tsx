import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { amount } from "@results/metrics";
import type { Reading, Summary } from "@results/model";
import { tableReading } from "../../model/measure";
import { Change } from "../charts/common";

const line = "max-sm:grid max-sm:grid-cols-3 max-sm:gap-x-1 max-sm:gap-y-1 max-sm:py-2";
const cell = "h-auto px-0 py-0 text-right whitespace-normal sm:py-3 sm:pl-2";
export function ReadingTable({
  list,
  set,
  caption,
}: {
  list: Reading[];
  set: Summary;
  caption: string;
}) {
  return (
    <Table aria-label={caption} className="w-full text-[13px] sm:text-sm xl:text-[15px]">
      <TableHeader>
        <TableRow className={line}>
          <TableHead className="px-0 whitespace-normal max-sm:col-span-full">{caption}</TableHead>
          {set.comparison.map((v) => (
            <TableHead className={cell} key={v}>
              {v}
            </TableHead>
          ))}
          <TableHead className={cell}>变化</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.map(tableReading).map((m) => (
          <TableRow key={m.id} className={line}>
            <TableCell className="p-0 font-medium whitespace-normal max-sm:col-span-full">
              {m.label}
            </TableCell>
            <TableCell className={cell}>{amount(m.before, m.unit)}</TableCell>
            <TableCell className={cell}>{amount(m.after, m.unit)}</TableCell>
            <TableCell className={cell}>
              <Change m={m} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
