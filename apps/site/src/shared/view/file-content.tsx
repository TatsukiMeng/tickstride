import { Alert, AlertTitle, AlertAction } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
export function FileContent<T>({
  request,
  name = "明细",
  children,
}: {
  request: UseQueryResult<T>;
  name?: string;
  children: (value: T) => ReactNode;
}) {
  if (request.isError)
    return (
      <Alert className="my-5 min-h-12">
        <AlertTitle>{name}加载失败</AlertTitle>
        <AlertAction>
          <Button variant="outline" onClick={() => void request.refetch()}>
            重试
          </Button>
        </AlertAction>
      </Alert>
    );
  if (request.isPending)
    return (
      <div className="my-5 grid gap-3" role="status">
        <span className="text-sm text-muted-foreground">正在读取{name}…</span>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-5 w-3/4" />
      </div>
    );
  return children(request.data);
}
