import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { directory, getSummary, useFilters, useFile } from "@/lib/site";
import type {
  Hardware,
  Reference,
  Environment,
  Detail,
  Summary,
  SummaryRow,
  Run,
} from "@results/model";
import { FileContent } from "./file";
import { loaderName, packName } from "./measure";

type Fields = Map<string, string>;
const gib = (bytes: number) => Number((bytes / 2 ** 30).toFixed(2)) + " GiB";
function workers(runs?: Run[]) {
  return [...new Set(runs?.map((r) => r.generationWorkers).filter((n) => n !== undefined))].join(
    "、",
  );
}
export function specifications(set: Summary, env: Environment, detail?: Detail) {
  const rows: Fields = new Map();
  function line(label: string, ...parts: (string | number | undefined | false)[]) {
    const value = parts.filter((x) => x !== undefined && x !== false && x !== "").join(" · ");
    if (value) rows.set(label, value);
  }
  const { baseline, candidate } = detail?.row ?? {};
  const a = workers(baseline?.runs),
    b = workers(candidate?.runs);
  const threads =
    a && a === b
      ? b + " 个工作线程"
      : [a && set.comparison[0] + " " + a, b && set.comparison[1] + " " + b]
          .filter(Boolean)
          .join(" / ");
  const { view, simulation } = set.input;
  const cpu = env.logicalProcessors ? env.logicalProcessors + " 个逻辑处理器" : undefined;
  line("处理器", env.cpu, env.physicalCores && env.physicalCores + " 核", cpu);
  for (const c of env.clusters ?? [])
    line(
      c.name,
      c.cores + " 核",
      c.threads && c.threads + " 线程",
      c.mhz && c.mhz + " MHz",
      c.cacheKiB && "L2 " + c.cacheKiB + " KiB",
    );
  line(
    "系统内存",
    env.memoryBytes && gib(env.memoryBytes),
    env.memoryType,
    env.memoryRateMTs && env.memoryRateMTs + " MT/s",
    env.memoryChannels && env.memoryChannels + " 通道",
  );
  line("系统", env.os, env.osVersion, env.hostArch?.toUpperCase());
  line("采集进程", env.collectorArch.toUpperCase());
  line("运行环境", env.execution, env.guestOS, env.guestArch, env.vcpus && env.vcpus + " vCPU");
  line("处理器配额", env.cpuQuota && env.cpuQuota + " 核", env.cpuSet && "可用核心 " + env.cpuSet);
  line("内存上限", env.memoryLimitBytes && gib(env.memoryLimitBytes));
  const power = [
    ...new Set(
      [...(baseline?.runs ?? []), ...(candidate?.runs ?? [])].map((r) => r.power).filter(Boolean),
    ),
  ];
  line("电源", env.power ?? power.join("、"));
  line("存储", env.storage);
  line("Java", env.java, env.javaArch);
  line("JVM 可用处理器", env.processors);
  line("垃圾收集器", env.gc);
  line(
    "堆内存设置",
    [
      env.xmsMiB && "初始 " + gib(env.xmsMiB * 2 ** 20),
      env.xmxMiB && "最大 " + gib(env.xmxMiB * 2 ** 20),
    ]
      .filter(Boolean)
      .join("，"),
  );
  line("世界生成", detail?.row.mods.c2meforge && "C2ME Forge", threads);
  if (view && view === simulation) line("视距和模拟距离", "均为 " + view + " 个区块");
  else {
    line("视距", view && view + " 个区块");
    line("模拟距离", simulation && simulation + " 个区块");
  }
  line(
    "GPU",
    env.gpu,
    env.gpuMemory,
    env.driver,
    env.backend ?? (env.gpu ? "本次使用 CPU" : undefined),
  );
  line("补录信息", env.manualFields?.join("、"), env.note);
  return rows;
}
function ReferenceCard({ url }: { url: string }) {
  const request = useFile<Reference>(url);
  return (
    <FileContent request={request} name="硬件资料">
      {(ref) =>
        ref.sources.map((s) => (
          <div key={s.id} className="reference-item">
            <div className="section-title">
              <span>
                {s.type === "spec" ? "厂商规格 · " + s.label : s.label + " · " + s.target}
              </span>
              <a href={s.url}>
                {s.source} <ArrowUpRight />
              </a>
            </div>
            {s.cores && (
              <div className="chip-info">
                <div className="chip" aria-hidden>
                  {s.cores.flatMap((c, i) =>
                    Array.from({ length: c.count }, (_, j) => (
                      <i className={"core-" + i} key={i + "." + j} />
                    )),
                  )}
                </div>
                <div>
                  {s.cores.map((c, i) => (
                    <div className={"core-" + i} key={c.name}>
                      {c.count} 个{c.name}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {Object.entries(s.facts ?? {}).map(([k, v]) => (
              <div className="section-title" key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
              </div>
            ))}
            {s.scores?.map((score) => (
              <div key={score.suite + score.version + score.metric}>
                <span>
                  {score.suite} {score.version} · {score.metric} · {score.method} · {score.count} 次
                </span>
                <strong>
                  {score.median} {score.unit}
                </strong>
              </div>
            ))}
            {s.type === "report" && (
              <small>
                {s.date} · {s.usage}
              </small>
            )}
          </div>
        ))
      }
    </FileContent>
  );
}
export function Comparison({
  first,
  second,
  labels,
}: {
  first: Fields;
  second: Fields;
  labels: [string, string];
}) {
  const keys = [...new Set([...first.keys(), ...second.keys()])];
  const diff = (key: string) => first.get(key) !== second.get(key);
  return (
    <div className="hardware-comparison">
      <div>
        <strong>{labels[0]}</strong>
        <strong>{labels[1]}</strong>
      </div>
      {keys
        .toSorted((a, b) => Number(diff(b)) - Number(diff(a)))
        .map((k) => (
          <div className={diff(k) ? "different" : ""} key={k}>
            <dt>{k}</dt>
            <dd>{first.get(k) ?? "未记录"}</dd>
            <dd>{second.get(k) ?? "未记录"}</dd>
          </div>
        ))}
    </div>
  );
}
function OtherValues({ first, host, other }: { first: Fields; host: Summary; other: Summary }) {
  const { params, update } = useFilters();
  const row = other.rows.find((r) => r.id === params.otherRow) ?? other.rows[0];
  const hardware = useFile<Hardware>(other.environments[row.environmentId].url);
  const detail = useFile<Detail>(row.detailUrl);
  return (
    <>
      {other.rows.length > 1 && (
        <NativeSelect
          value={row.id}
          aria-label="对比组合"
          onChange={(e) => void update({ otherRow: e.target.value })}
        >
          {other.rows.map((r) => (
            <NativeSelectOption key={r.id} value={r.id}>
              {r.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      <FileContent request={hardware} name="对比环境">
        {(data) => (
          <FileContent request={detail}>
            {(d) => (
              <Comparison
                labels={[
                  host.pack ? packName(host) : host.title,
                  other.pack ? packName(other) : other.title,
                ]}
                first={new Map([["游戏和加载器", host.game + " · " + loaderName(host)], ...first])}
                second={
                  new Map([
                    ["游戏和加载器", other.game + " · " + loaderName(other)],
                    ...specifications(other, data.environment, d),
                  ])
                }
              />
            )}
          </FileContent>
        )}
      </FileContent>
    </>
  );
}
function CompareWith({
  host,
  first,
  others,
}: {
  host: Summary;
  first: Fields;
  others: typeof directory;
}) {
  const { params, update } = useFilters();
  const picked = others.find((s) => s.id === params.compare) ?? others[0];
  const request = useQuery({
    queryKey: ["summary", picked.id],
    queryFn: () => getSummary(picked.id),
  });
  return (
    <div className="other-env">
      <NativeSelect
        aria-label="对比测试环境"
        value={picked.id}
        onChange={(e) => void update({ compare: e.target.value, otherRow: undefined })}
      >
        {others.map((s) => (
          <NativeSelectOption value={s.id} key={s.id}>
            {s.pack ? packName(s) : s.title} · {loaderName(s)} · {s.environments[0].cpu} · {s.id}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FileContent request={request} name="对比记录">
        {(data) => <OtherValues first={first} host={host} other={data} />}
      </FileContent>
    </div>
  );
}
export function HardwarePanel({ set, row }: { set: Summary; row: SummaryRow }) {
  const { params, update } = useFilters();
  const request = useFile<Hardware>(set.environments[row.environmentId].url);
  const detail = useFile<Detail>(row.detailUrl);
  const others = directory
    .filter((s) => s.id !== set.id)
    .toSorted((a, b) => Number(b.scenario === set.scenario) - Number(a.scenario === set.scenario));
  return (
    <aside className="hardware" aria-label="测试环境" id="hardware">
      <div className="section-title">
        <h2>测试环境</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="关闭测试环境"
          onClick={() =>
            void update({
              env: undefined,
              ref: undefined,
              compare: undefined,
              otherRow: undefined,
            })
          }
        >
          <X />
        </Button>
      </div>
      <p className="subtle">
        Minecraft {set.game} · {loaderName(set)}
      </p>
      <FileContent request={request} name="测试环境">
        {(data) => {
          const fields = specifications(set, data.environment, detail.data);
          return (
            <>
              {params.compare && others.length ? (
                <CompareWith first={fields} host={set} others={others} />
              ) : (
                <dl className="hardware-values">
                  {[...fields].map(([key, val]) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{val}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!!others.length && (
                <Button
                  variant="link"
                  className="text-button"
                  onClick={() =>
                    void update({
                      compare: params.compare ? undefined : others[0].id,
                      otherRow: undefined,
                    })
                  }
                >
                  {params.compare ? "结束对比" : "对比环境"} <ArrowUpRight data-icon="inline-end" />
                </Button>
              )}
              {!!data.references.length && (
                <section className="references">
                  <Button
                    variant="ghost"
                    aria-expanded={!!params.ref}
                    onClick={() => void update({ ref: params.ref ? undefined : 1 })}
                  >
                    同型号参考 <ChevronDown data-icon="inline-end" />
                  </Button>
                  {params.ref
                    ? data.references.map((x) => <ReferenceCard key={x.url} url={x.url} />)
                    : null}
                </section>
              )}
            </>
          );
        }}
      </FileContent>
    </aside>
  );
}
