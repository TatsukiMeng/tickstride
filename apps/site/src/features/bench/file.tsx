import { Button } from "@/components/ui/button";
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
      <div className="file-message" role="alert">
        {name}加载失败{" "}
        <Button variant="outline" onClick={() => void request.refetch()}>
          重试
        </Button>
      </div>
    );
  if (request.isPending)
    return (
      <p className="file-message" role="status">
        正在读取{name}…
      </p>
    );
  return children(request.data);
}
