import { RootProvider } from "fumadocs-ui/provider/tanstack";
import { Suspense } from "react";
import { cn } from "cn";
import { ArrowUpRight } from "lucide-react";
import { Crumbs, Links } from "@/shared/view/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { articleViewModel, useArticle, useIndex, type ArticleProps } from "../viewmodel/article";
import { ArticleContent } from "./content";
import styles from "./article.module.css";

function Directory({ menu }: { menu: ReturnType<typeof articleViewModel>["menu"] }) {
  return (
    <nav
      aria-label="文档目录"
      className="flex gap-1.5 overflow-x-auto md:block md:border-r md:pr-5"
    >
      {menu.map(({ title, group, entries }) => (
        <div
          key={title}
          className="flex gap-1.5 md:block md:not-first:mt-6 md:not-first:border-t md:not-first:pt-6"
        >
          <h2 className="mt-1 mb-5 hidden text-xl md:block">{title}</h2>
          {group && <small className="mb-3 hidden text-base md:block">{group}</small>}
          {entries.map(({ title, active, path }) => (
            <Links
              key={path}
              path={path}
              className={cn(
                "block px-3 py-2 text-sm font-normal whitespace-nowrap text-foreground md:my-1 md:text-base md:whitespace-normal",
                active && "border-l-3 border-primary bg-accent font-semibold text-primary",
              )}
            >
              {title}
            </Links>
          ))}
        </div>
      ))}
    </nav>
  );
}

function Body(props: ArticleProps) {
  const { page } = props;
  const vm = useArticle(props);
  return (
    <>
      <article className="min-w-0 text-base leading-[1.9] md:text-[clamp(17px,1.31vw,21px)]">
        <h1 className="mb-3.5">{page.title}</h1>
        <div className="mb-7 text-[.91em] font-semibold text-primary">{vm.metadata}</div>
        <div className={styles.body}>
          <ArticleContent vm={vm} config={!!page.id} />
        </div>
        {vm.related.length > 0 && (
          <section className="mt-10 border-t pt-7">
            <h2 className="mb-4">相关实测</h2>
            <div className="flex flex-wrap gap-x-8 gap-y-3 text-[.93em]">
              {vm.related.map((r) => (
                <Links key={r.path} path={r.path}>
                  {r.title} <ArrowUpRight />
                </Links>
              ))}
            </div>
          </section>
        )}
      </article>
      <aside className="min-w-0 text-muted-foreground md:max-[68.75rem]:col-start-2 md:max-[68.75rem]:flex md:items-start md:gap-8">
        {vm.picture ? (
          <>
            <figure className="max-w-[342px] md:max-[68.75rem]:w-2/5">
              <img width="342" height="251" className="h-auto w-full" src={vm.picture.src} alt="" />
              <figcaption className="mt-5 mb-2 font-semibold text-foreground">
                {vm.picture.caption}
              </figcaption>
              {vm.picture.description && <p>{vm.picture.description}</p>}
            </figure>
            <dl className="mt-6 min-w-0 flex-1 border-t pt-6 md:max-[68.75rem]:mt-0 md:max-[68.75rem]:border-0 md:max-[68.75rem]:pt-0">
              <div>
                <dt>配置键</dt>
                <dd className="mt-2 mb-7 font-mono text-foreground [overflow-wrap:anywhere]">
                  {page.key}
                </dd>
              </div>
              {vm.facts.map(([k, v]) => (
                <div key={k} className="mt-4 flex justify-between gap-3">
                  <dt>{k}</dt>
                  <dd className="font-medium text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <nav className="hidden gap-3 border-l pl-7 min-[68.75rem]:grid" aria-label="本页目录">
            <strong>本页目录</strong>
            {vm.toc.map((item) => (
              <a className="font-normal" key={item.url} href={item.url}>
                {item.title}
              </a>
            ))}
          </nav>
        )}
      </aside>
    </>
  );
}

export function DocsIndex({ section }: { section: "config" | "guide" }) {
  return <DocsPage {...useIndex(section)} />;
}
export function DocsPage(props: ArticleProps) {
  const { config, crumbs, menu, versions, missing } = articleViewModel(props);
  return (
    <RootProvider theme={{ enabled: false }} search={{ enabled: false }}>
      <Crumbs items={crumbs} />
      <div className="flex min-h-[66vh] flex-col gap-6 pt-2 md:grid md:grid-cols-[180px_minmax(0,1fr)] md:gap-8 min-[68.75rem]:grid-cols-[17%_minmax(0,1fr)_24%] min-[68.75rem]:gap-[clamp(32px,4vw,66px)]">
        <Directory menu={menu} />
        {config ? (
          <Suspense fallback={<Skeleton className="h-52 w-full" aria-label="正在读取文档" />}>
            <Body page={config} target={props.target} />
          </Suspense>
        ) : (
          <article className="grid content-start gap-4">
            <h1>{missing}</h1>
            <p>可用版本</p>
            {versions.map((v) => (
              <Links key={v.path} path={v.path}>
                {v.label} <ArrowUpRight />
              </Links>
            ))}
          </article>
        )}
      </div>
    </RootProvider>
  );
}
