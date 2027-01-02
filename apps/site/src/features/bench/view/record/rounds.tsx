import { lazy, Suspense } from "react";
import type { Detail, Reading, Summary } from "@results/model";
import { Skeleton } from "@/components/ui/skeleton";
import { Note } from "@/shared/view/layout";
import { Disclosure } from "@/shared/view/disclosure";
import { roundDifferences, roundViewModel } from "../../viewmodel/record";
import { ReadingTable } from "./reading-table";
const Distribution = lazy(() => import("../charts/distribution"));

type Props = { set: Summary; detail: Detail; m: Reading };
export function RoundDifferences({ detail, m }: Pick<Props, "detail" | "m">) {
  const values = roundDifferences(detail, m);
  if (!values.length) return null;
  return (
    <div className="-mt-4 mb-6 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm tabular-nums">
      <span className="text-muted-foreground max-sm:w-full">加装后各轮用时变化</span>
      {values.map(({ id, label, delta }) => (
        <span key={id} className="flex gap-1.5 max-sm:flex-col">
          <span className="text-muted-foreground">{label}</span>
          <strong className="whitespace-nowrap">{delta}</strong>
        </span>
      ))}
    </div>
  );
}

function Values({ set, detail, m }: Props) {
  const { values, description } = roundViewModel(set, detail, m);
  return (
    <>
      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
        <Suspense fallback={<Skeleton className="h-[220px]" />}>
          <Distribution values={values} set={set} />
        </Suspense>
        <div className="min-w-0">
          <ReadingTable set={set} list={values} caption={m.label} />
          <Note>{description}</Note>
        </div>
      </div>
      {set.kind === "queries" && <Note>{set.method}</Note>}
    </>
  );
}
export function Rounds(props: Props) {
  if (props.detail.row.candidate.runs.length === 1) return null;
  return (
    <div className="mt-6">
      <Disclosure title={"各轮记录 · " + props.m.label}>
        <Values {...props} />
      </Disclosure>
    </div>
  );
}
