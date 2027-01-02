import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Search, Link2, Check, ArrowUpRight } from "lucide-react";
import { Button } from "./ui/button";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
import { articlePath, repo, targetId } from "@/lib/content";
import { targets, useTarget } from "@/lib/site";
const SearchBox = lazy(() => import("@/features/docs/search"));
export const Links = ({
  path,
  children,
  className,
}: {
  path: string;
  children: ReactNode;
  className?: string;
}) => {
  const [to, q] = path.split("?");
  const query = Object.fromEntries(new URLSearchParams(q));
  const target = useTarget();
  if (!to.startsWith("/docs/") && target !== targets[0] && !query.build) query.build = target.build;
  return (
    <Link to={to} search={query} className={className}>
      {children}
    </Link>
  );
};
export function Copy({ text, label = "复制链接" }: { text?: string; label?: string }) {
  const [result, set] = useState("");
  useEffect(() => {
    if (result) {
      const id = setTimeout(() => set(""), 2000);
      return () => clearTimeout(id);
    }
  }, [result]);
  return (
    <Button
      variant="ghost"
      className="copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text ?? location.href);
          set("已复制");
        } catch {
          set("请手动复制");
        }
      }}
    >
      {result === "已复制" ? (
        <Check data-icon="inline-start" />
      ) : (
        <Link2 data-icon="inline-start" />
      )}
      <span aria-live="polite">{result || label}</span>
    </Button>
  );
}
export function Crumbs({ items }: { items: [string, string?][] }) {
  return (
    <div className="crumb-row">
      <nav aria-label="当前位置">
        {items.map(([label, path], i) => (
          <span key={i}>{path ? <Links path={path}>{label}</Links> : label}</span>
        ))}
      </nav>
      <Copy />
    </div>
  );
}
export function Header() {
  const target = useTarget(),
    { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const nav = [
    ["使用指南", articlePath(target, "guide/install"), "/guide/"],
    ["配置参考", articlePath(target, "config/worldgen/columns"), "/config/"],
    ["性能实测", "/bench/worldgen/", "/bench/"],
    ["整合包", "/packs/", "/packs/"],
  ];
  return (
    <header className="mast">
      <div className="wrap bar">
        <Links path="/" className="brand">
          <svg viewBox="0 0 36 36" aria-hidden>
            <path
              fill="currentColor"
              d="M0 0h36v12H24v24H12V12H0zM0 24h6v6H0zm6-6h6v6H6zm18 0h6v6h-6zm6-6h6v6h-6z"
            />
          </svg>
          Tickstride
        </Links>
        <nav aria-label="主导航">
          {nav.map(([label, path, key]) => (
            <Links key={key} path={path} className={pathname.includes(key) ? "chosen" : undefined}>
              {label}
            </Links>
          ))}
        </nav>
        <div className="bar-actions">
          <div className="build-selection">
            <span className="short-build">
              {target.game} / {target.name} · {target.build}
            </span>
            <NativeSelect
              aria-label="游戏版本、加载器和构建"
              value={target.build}
              onChange={(e) => {
                const t = targets.find((v) => v.build === e.target.value)!;
                const doc = pathname.split("/docs/" + targetId(target) + "/")[1];
                if (doc) void navigate({ to: articlePath(t, doc.replace(/\/$/, "")) });
                else
                  void navigate({
                    to: "./",
                    search: { ...search, build: t.build },
                    resetScroll: false,
                  });
              }}
            >
              {targets.map((t) => (
                <NativeSelectOption key={t.build} value={t.build}>
                  {t.game} / {t.name} · {t.build}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <Button
            variant="ghost"
            className="search-key"
            aria-label="搜索"
            onClick={() => setOpen(true)}
          >
            <Search data-icon="inline-start" />
            <span>搜索</span>
          </Button>
        </div>
      </div>
      {open && (
        <Suspense fallback={null}>
          <SearchBox target={target} close={() => setOpen(false)} />
        </Suspense>
      )}
    </header>
  );
}
export function Footer() {
  return (
    <footer className="wrap foot">
      <div>
        <b>Tickstride</b>
        <span>Minecraft 服务端性能优化</span>
      </div>
      <a href={repo}>
        GitHub <ArrowUpRight />
      </a>
    </footer>
  );
}
