import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { invoke } from "../recording";
import { java, target } from "./host";
import { localReport } from "./offline";

type Span = { start: number; end: number; kind: string; id: string };
type Sample = { time: number; frames: number[] };
type Timeline = { spans: Span[]; samples: Sample[] };
type Filter = { kind?: string; id?: string; frame?: string };

export function correlate(text: string, filter: Filter) {
  const methods: string[] = [],
    threads = new Map<string, Timeline>();
  let pausesNs = 0,
    total = 0,
    matched = 0,
    selected = 0;
  for (const line of text.split("\n")) {
    const [type, thread, time, ...fields] = line.split("\t");
    if (type === "m") {
      methods[+thread] = time;
      continue;
    }
    if (type === "gc") {
      pausesNs = +thread;
      continue;
    }
    if (!threads.has(thread)) threads.set(thread, { spans: [], samples: [] });
    const timeline = threads.get(thread)!;
    if (type === "s") {
      timeline.samples.push({ time: +time, frames: fields.map(Number) });
      total++;
    } else if (type === "w")
      timeline.spans.push({ start: +time, end: +fields[0], kind: fields[1], id: fields[2] });
  }
  if (!total) throw Error("录制里没有 jdk.ExecutionSample，请选带 --samples 的诊断记录");
  const events = new Map<string, number>(),
    leaf = new Map<string, number>(),
    inclusive = new Map<string, number>();
  const add = (map: Map<string, number>, name: string) => map.set(name, (map.get(name) ?? 0) + 1);
  for (const { spans, samples } of threads.values()) {
    if (!samples.length) continue;
    spans.sort((a, b) => a.start - b.start || b.end - a.end);
    samples.sort((a, b) => a.time - b.time);
    let i = 0,
      active: Span[] = [];
    for (const { time, frames } of samples) {
      active = active.filter((span) => time < span.end);
      while (i < spans.length && spans[i].start <= time) {
        const span = spans[i++];
        if (time < span.end) active.push(span);
      }
      if (active.length) matched++;
      const hit = active.findLast(
        (s) => (!filter.id || s.id === filter.id) && (!filter.kind || s.kind === filter.kind),
      );
      if (!hit && (filter.kind || filter.id)) continue;
      if (filter.frame && !frames.some((f) => methods[f].includes(filter.frame!))) continue;
      selected++;
      add(events, hit ? hit.kind + " " + hit.id : "未归属");
      if (frames.length) add(leaf, methods[frames[0]]);
      for (const frame of new Set(frames)) add(inclusive, methods[frame]);
    }
  }
  const sort = (counts: Map<string, number>) =>
    [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    total,
    matched,
    unmatched: total - matched,
    selected,
    pausesNs,
    events: sort(events),
    leaf: sort(leaf),
    inclusive: sort(inclusive),
  };
}

export async function samples(args: string[]) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      id: { type: "string" },
      kind: { type: "string" },
      frame: { type: "string" },
    },
  });
  if (positionals.length !== 1)
    throw Error("用法：samples 诊断目录 [--kind 事件类型] [--id 注册名] [--frame 栈帧片段]");
  const dir = resolve(positionals[0]);
  const text = await invoke([
    java,
    "tools/worldgen/SampleEvents.java",
    join(dir, "generation.jfr"),
    join(target, "build/mixin/mappings.tsrg"),
  ]);
  const stats = correlate(text, values);
  const dest = await localReport("samples");
  const report = [
    "# CPU 采样 · " + basename(dir),
    "",
    `整份录制 ${stats.total} 个样本，匹配游戏事件 ${stats.matched} 个，未归属 ${stats.unmatched} 个。GC 暂停合计 ${(stats.pausesNs / 1e6).toFixed(3)} ms。筛选后 ${stats.selected} 个样本。`,
    ...(
      [
        ["所属事件", stats.events],
        ["栈顶方法", stats.leaf],
        ["调用栈包含的方法", stats.inclusive],
      ] as const
    ).flatMap(([label, list]) =>
      list.length
        ? [
            "",
            "| " + label + " | 样本 | 占筛选结果 |",
            "| --- | ---: | ---: |",
            ...list
              .slice(0, 20)
              .map(
                ([name, n]) => `| ${name} | ${n} | ${((n / stats.selected) * 100).toFixed(2)}% |`,
              ),
          ]
        : [],
    ),
  ].join("\n");
  await Bun.write(
    join(dest, "summary.json"),
    JSON.stringify({ dir, filter: values, ...stats }, null, 2),
  );
  await Bun.write(join(dest, "report.md"), report + "\n");
  console.log(dest + "\n" + report);
}
