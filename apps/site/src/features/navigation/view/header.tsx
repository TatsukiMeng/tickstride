import { lazy, Suspense } from "react";
import { ArrowUpRight, Search, ChevronDown } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";
import { Links } from "@/shared/view/navigation";
import { PageWidth } from "@/shared/view/layout";
import { repo } from "@/shared/model/content";
import { useHeader } from "../viewmodel/use-header";
const SearchBox = lazy(() => import("@/features/docs/view/search"));

function VersionMenu({
  target,
  current,
  versions,
  select,
}: Pick<ReturnType<typeof useHeader>, "target" | "current" | "versions" | "select">) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="h-auto min-h-9 min-w-0 shrink px-1.5 sm:px-3" />}
        aria-label="游戏版本、加载器和构建"
      >
        <span className="min-w-0 text-right text-xs leading-tight sm:text-sm lg:text-base">
          {target.game} / {target.name}
          <span className="block font-mono text-xs text-muted-foreground sm:ml-2 sm:inline sm:text-sm">
            {target.build}
          </span>
        </span>
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>游戏版本、加载器和构建</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={current} onValueChange={select}>
            {versions.map((v) => (
              <DropdownMenuRadioItem key={v.id} value={v.id} className="min-h-10">
                {v.game} / {v.name}
                <code className="ml-auto mr-2">{v.build}</code>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Header() {
  const vm = useHeader();
  return (
    <header className="border-b">
      <PageWidth className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-1 pt-3 min-[56.25rem]:flex min-[56.25rem]:h-[clamp(70px,5.6vw,86px)] min-[56.25rem]:gap-6 min-[56.25rem]:pt-0 xl:gap-20">
        <Links
          path="/"
          className="flex items-center gap-[.36em] text-[clamp(21px,2vw,32px)] font-[780] tracking-[-.055em] text-foreground hover:no-underline"
        >
          <svg viewBox="0 0 36 36" className="size-[1.08em]" aria-hidden>
            <path
              fill="currentColor"
              d="M0 0h36v12H24v24H12V12H0zM0 24h6v6H0zm6-6h6v6H6zm18 0h6v6h-6zm6-6h6v6h-6z"
            />
          </svg>
          Tickstride
        </Links>
        <nav
          aria-label="主导航"
          className="col-span-2 row-start-2 flex h-12 items-center justify-between gap-1 sm:justify-start sm:gap-7 min-[56.25rem]:h-full min-[56.25rem]:gap-5 xl:gap-10"
        >
          {vm.items.map(({ title, path, active }) => (
            <Links
              key={title}
              path={path}
              className={cn(
                "relative flex h-full items-center text-[15px] font-[560] whitespace-nowrap text-foreground hover:text-primary hover:no-underline sm:text-base xl:text-lg",
                active &&
                  "text-primary after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:bg-primary",
              )}
            >
              {title}
            </Links>
          ))}
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-0 sm:gap-2 xl:gap-4">
          <VersionMenu {...vm} />
          <Separator
            orientation="vertical"
            className="hidden data-[orientation=vertical]:h-6 sm:block"
          />
          <Button variant="ghost" aria-label="搜索" onClick={vm.showSearch}>
            <Search data-icon="inline-start" />
            <span className="hidden lg:inline">搜索</span>
            {vm.shortcut && <Kbd className="hidden xl:inline-flex">{vm.shortcut}</Kbd>}
          </Button>
        </div>
      </PageWidth>
      {vm.open && (
        <Suspense fallback={null}>
          <SearchBox target={vm.target} close={vm.closeSearch} />
        </Suspense>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <PageWidth>
      <footer className="mt-12 flex min-h-16 items-center justify-between gap-6 border-t text-sm text-muted-foreground sm:mt-16 sm:min-h-20">
        <b className="text-lg font-[740] tracking-tight text-foreground">Tickstride</b>
        <span className="mr-auto hidden sm:block">Minecraft 服务端性能优化</span>
        <a href={repo}>
          GitHub <ArrowUpRight />
        </a>
      </footer>
    </PageWidth>
  );
}
