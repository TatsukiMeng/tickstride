import { RootProvider } from "fumadocs-ui/provider/tanstack";
import { use, Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { source } from "./source";
import {
  articlePath,
  repo,
  componentPath,
  optionValue,
  resolveArticle,
  type Target,
  type Article,
  runPath,
} from "@/lib/content";
import { articles, targets, asset } from "@/lib/site";
import { Copy, Crumbs, Links } from "@/components/navigation";
import examples from "@data/examples.json";
import type { Summary } from "@results/model";
import { amount, percent } from "@results/metrics";

function Command({ value }: { value: string }) {
  return (
    <div className="snippet">
      <code>{value}</code>
      <Copy text={value} label={value.startsWith("-D") ? "复制参数" : "复制命令"} />
    </div>
  );
}
function BenchResult({ set, row }: { set: string; row: string }) {
  const group = (examples as unknown as Summary[]).find((s) => s.id === set)!;
  const item = group.rows.find((r) => r.id === row)!;
  const m = item.readings[0];
  return (
    <Links path={runPath(group) + "?row=" + row}>
      {item.label}　{amount(m.before, m.unit)} → {amount(m.after, m.unit)}（{percent(m.percent)}）
    </Links>
  );
}
export function Body({ page, target }: { page: Article; target: Target }) {
  const { body: Content, toc } = use(source.getPage(page.path)!.load());
  function ConfigExample({ option }: { option: string }) {
    const config = resolveArticle(
      articles.find((a) => a.id === option)!,
      target,
    )!;
    const value = optionValue(config, !config.default);
    if (!page.id) return <Command value={value} />;
    return (
      <>
        <h2>{config.default ? "关闭" : "开启"}优化</h2>
        <p>
          在服务端的 <code>{config.file}</code> 中另起一行，加上以下参数。
        </p>
        <Command value={value} />
        <p>删除这行即可恢复默认。修改后重启服务器。</p>
      </>
    );
  }
  return (
    <>
      <article className="article">
        <h1>{page.title}</h1>
        <div className="doc-meta">
          {page.id ? (
            <>
              {page.default ? "默认开启" : "默认关闭"} · {page.side} · {page.activation}
            </>
          ) : (
            <>
              Minecraft {target.game} · {target.name} {target.range}
            </>
          )}
        </div>
        <Content
          components={{
            Command,
            ConfigExample,
            BenchResult,
            BuildSource: () =>
              target.download ? (
                <a href={target.download}>下载 Tickstride</a>
              ) : (
                <a href={repo + "/tree/" + target.build}>
                  查看构建 {target.build} 的源码 <ArrowUpRight />
                </a>
              ),
            ArtifactPath: () => (
              <p>
                构建好的 JAR 位于{" "}
                <code>
                  targets/{target.game}/{target.loader}/build/pack/tickstride.jar
                </code>
                。
              </p>
            ),
          }}
        />
        {page.component && (
          <div className="related">
            <h2>相关实测</h2>
            <Links path={componentPath(page.component)}>
              {page.title.replace(/优化$/, "")}实测 <ArrowUpRight />
            </Links>
            {page.component === "columns" && target === targets[0] && (
              <Links path={articlePath(target, "guide/compatibility")}>
                与 C2ME Forge 一起使用 <ArrowUpRight />
              </Links>
            )}
          </div>
        )}
      </article>
      <aside className="doc-notes">
        {page.id ? (
          <>
            <figure>
              <img
                width="342"
                height="251"
                src={asset(
                  "art/" + (page.component === "columns" ? "village" : page.component) + ".svg",
                )}
                alt=""
              />
              <figcaption>
                {page.component === "columns" ? "村庄选址示意" : page.title + "示意"}
              </figcaption>
              {page.component === "columns" && <p>蓝线标出建筑两侧的地形列。</p>}
            </figure>
            <dl>
              <dt>配置键</dt>
              <dd className="mono">{page.key}</dd>
              <div>
                <dt>默认值</dt>
                <dd>{String(page.default)}</dd>
              </div>
              <div>
                <dt>可选值</dt>
                <dd>{page.values?.join(" / ")}</dd>
              </div>
              <div>
                <dt>配置方式</dt>
                <dd>JVM 启动参数</dd>
              </div>
            </dl>
          </>
        ) : (
          <nav>
            <strong>本页目录</strong>
            {toc.map((item) => (
              <a key={item.url} href={item.url}>
                {item.title}
              </a>
            ))}
          </nav>
        )}
      </aside>
    </>
  );
}
export function DocsPage({ page, target }: { page: Article; target: Target }) {
  const config = resolveArticle(page, target);
  return (
    <RootProvider theme={{ enabled: false }} search={{ enabled: false }}>
      <Crumbs
        items={
          page.id
            ? [["配置参考", "/config/"], ["世界生成", "/bench/worldgen/"], [page.title]]
            : [["使用指南", "/docs/"], [page.title]]
        }
      />
      <div className="doc-layout">
        <nav className="doc-nav" aria-label="文档目录">
          {["配置参考", "使用指南"].map((title, i) => (
            <div key={title}>
              <h2>{title}</h2>
              {!i && <small>世界生成</small>}
              {articles
                .filter((a) => Boolean(a.id) === !i && resolveArticle(a, target))
                .map((a) => (
                  <Links
                    className={a.slug === page.slug ? "current" : undefined}
                    path={articlePath(target, a.slug)}
                    key={a.slug}
                  >
                    {a.title}
                  </Links>
                ))}
            </div>
          ))}
        </nav>
        {config ? (
          <Suspense fallback={<p>正在读取文档…</p>}>
            <Body page={config} target={target} />
          </Suspense>
        ) : (
          <article className="article">
            <h1>
              {page.id && !target.options.includes(page.id)
                ? "这个版本没有" + page.title + "开关"
                : "这个版本还没有使用说明"}
            </h1>
            <p>可用版本</p>
            {targets
              .filter((t) => resolveArticle(page, t))
              .map((t) => (
                <Links key={t.build} path={articlePath(t, page.slug)}>
                  {t.game} {t.name} · {t.build} <ArrowUpRight />
                </Links>
              ))}
          </article>
        )}
      </div>
    </RootProvider>
  );
}
