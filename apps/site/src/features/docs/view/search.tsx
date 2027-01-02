import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Links } from "@/shared/view/navigation";
import type { Target } from "@/shared/model/content";
import { useSearch } from "../viewmodel/use-search";

export default function SearchBox({ target, close }: { target: Target; close: () => void }) {
  const { input, results, message, isLoading, change } = useSearch(target);
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>搜索 Tickstride</DialogTitle>
          <DialogDescription>
            {target.game} · {target.name} · {target.build}
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          aria-label="搜索文档和实测"
          value={input}
          placeholder="输入功能名、模组或完整启动参数"
          onChange={(e) => change(e.target.value)}
        />
        <div className="grid max-h-[55svh] gap-2 overflow-auto" role="region" aria-label="搜索结果">
          {results.map((r) => (
            <Links
              path={r.url}
              key={r.url}
              onClick={close}
              className="flex items-center gap-4 px-2.5 py-2 hover:bg-secondary hover:no-underline focus-visible:bg-secondary"
            >
              <small className="min-w-16">{r.kind}</small>
              {r.title}
            </Links>
          ))}
          {!results.length && (
            <p
              role="status"
              className="flex items-center gap-2 p-2.5 text-sm text-muted-foreground"
            >
              {isLoading && <Spinner />}
              {message}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
