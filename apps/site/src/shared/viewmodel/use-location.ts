import { useLocation, useNavigate, useHydrated } from "@tanstack/react-router";
import { targets } from "../model/catalog";
import { targetId } from "../model/content";
import type { Params } from "../model/url";
function useParams() {
  const search = useLocation({ select: (l) => l.search });
  // 同一个预渲染文件服务于所有筛选组合。首帧沿用静态内容，接管后再恢复地址栏状态。
  return (useHydrated() ? search : {}) as Params;
}
export function useTarget() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const params = useParams();
  return (
    targets.find((t) => pathname.includes("/docs/" + targetId(t) + "/")) ??
    targets.find((t) => t.build === params.build) ??
    targets[0]
  );
}
export function useFilters() {
  const params = useParams(),
    navigate = useNavigate();
  function update(changes: Params, resetScroll = false) {
    return navigate({ to: "./", search: { ...params, ...changes }, resetScroll });
  }
  return { params, update };
}
