import { ArrowUpRight } from "lucide-react";
import { amount, percent } from "@results/metrics";
import { Copy, Links } from "@/shared/view/navigation";
import { embeddedResult } from "../model/articles";
import type { useArticle } from "../viewmodel/article";

function Command({ value }: { value: string }) {
  return (
    <div className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-3 bg-foreground p-4 text-background lg:p-6">
      <code className="min-w-0">{value}</code>
      <Copy text={value} label={value.startsWith("-D") ? "复制参数" : "复制命令"} />
    </div>
  );
}
function BenchResult({ set, row }: { set: string; row: string }) {
  const { label, path, reading: m, count } = embeddedResult(set, row);
  return (
    <Links path={path}>
      {label} · {count === 1 ? "单次实测" : count + " 轮均值"}　{amount(m.before, m.unit)} →{" "}
      {amount(m.after, m.unit)}（{percent(m.percent)}）
    </Links>
  );
}
export function ArticleContent({
  vm,
  config,
}: {
  vm: ReturnType<typeof useArticle>;
  config: boolean;
}) {
  const { Content, example, buildLink, artifact } = vm;
  return (
    <Content
      components={{
        Command,
        BenchResult,
        ConfigExample: ({ option }: { option: string }) => {
          const { file, value, action } = example(option);
          if (!config) return <Command value={value} />;
          return (
            <>
              <h2>{action}优化</h2>
              <p>
                在服务端的 <code>{file}</code> 中另起一行，加上以下参数。
              </p>
              <Command value={value} />
              <p>删除这行即可恢复默认。修改后重启服务器。</p>
            </>
          );
        },
        BuildSource: () => (
          <a href={buildLink.href}>
            {buildLink.title} <ArrowUpRight />
          </a>
        ),
        ArtifactPath: () => (
          <p>
            构建好的 JAR 位于 <code>{artifact}</code>。
          </p>
        ),
      }}
    />
  );
}
