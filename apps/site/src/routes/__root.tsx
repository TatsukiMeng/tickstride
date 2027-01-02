import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Footer, Header, Links } from "@/components/navigation";
import styles from "@/styles/site.css?url";
export const Route = createRootRoute({
  validateSearch: (s: Record<string, unknown>) => s,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Tickstride · Minecraft 服务端性能优化模组" },
      {
        name: "description",
        content: "Tickstride 服务端安装、配置参考、整合包适配和性能实测。",
      },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      {
        rel: "icon",
        href:
          "data:image/svg+xml," +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><path fill="#175b99" d="M0 0h36v12H24v24H12V12H0zM0 24h6v6H0zm6-6h6v6H6zm18 0h6v6h-6zm6-6h6v6h-6z"/></svg>',
          ),
      },
    ],
  }),
  component: Root,
  notFoundComponent: () => (
    <div className="notice">
      <h1>找不到这个页面</h1>
      <Links path="/">返回首页</Links>
    </div>
  ),
  errorComponent: ({ reset }) => (
    <div className="notice">
      页面加载失败。<button onClick={reset}>重试</button>
    </div>
  ),
});
function Root() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } }),
  );
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={client}>
          <a className="skip" href="#main">
            跳至正文
          </a>
          <Header />
          <main className="wrap" id="main">
            <Outlet />
          </main>
          <Footer />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
