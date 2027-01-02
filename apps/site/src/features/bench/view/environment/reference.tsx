import { ArrowUpRight } from "lucide-react";
import { cn } from "cn";
import { SectionTitle } from "@/shared/view/layout";
import { FileContent } from "@/shared/view/file-content";
import { useReference } from "../../viewmodel/use-hardware";
import styles from "./chip.module.css";

export function ReferenceCard({ url }: { url: string }) {
  const request = useReference(url);
  return (
    <FileContent request={request} name="硬件资料">
      {(ref) =>
        ref.sources.map((s) => (
          <section key={s.id} className="grid gap-3">
            <SectionTitle>
              <span>
                {s.type === "spec" ? "厂商规格 · " + s.label : s.label + " · " + s.target}
              </span>
              <a className="text-sm" href={s.url}>
                {s.source} <ArrowUpRight />
              </a>
            </SectionTitle>
            {s.cores && (
              <div className="my-4 flex items-center justify-around gap-4">
                <div className={cn(styles.chip, "min-w-0 basis-[185px]")} aria-hidden>
                  {s.cores.flatMap((c, i) =>
                    Array.from({ length: c.count }, (_, j) => (
                      <i className={styles.core} data-group={i} key={i + "." + j} />
                    )),
                  )}
                </div>
                <div className="grid shrink-0 gap-3 font-semibold text-foreground">
                  {s.cores.map((c, i) => (
                    <div className={cn(styles.core, styles.key)} data-group={i} key={c.name}>
                      {c.count} 个{c.name}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {Object.entries(s.facts ?? {}).map(([key, value]) => (
              <SectionTitle key={key}>
                <span>{key}</span>
                <strong className="text-foreground">{value}</strong>
              </SectionTitle>
            ))}
            {s.scores?.map((score) => (
              <SectionTitle key={score.suite + score.version + score.metric}>
                <span>
                  {score.suite} {score.version} · {score.metric} · {score.method} · {score.count} 次
                </span>
                <strong>
                  {score.median} {score.unit}
                </strong>
              </SectionTitle>
            ))}
            {s.type === "report" && (
              <small>
                {s.date} · {s.usage}
              </small>
            )}
          </section>
        ))
      }
    </FileContent>
  );
}
