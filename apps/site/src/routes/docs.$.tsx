import { createFileRoute, notFound } from "@tanstack/react-router";
import { findArticle } from "@/features/docs/find";
import { DocsPage } from "@/features/docs/article";
import { source } from "@/features/docs/source";
export const Route = createFileRoute("/docs/$")({
  loader: async ({ params }) => {
    const info = findArticle(params._splat ?? "");
    if (!info) throw notFound();
    await source.getPage(info.page.path)!.preload();
    return info.page.title;
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData + " · Tickstride" }] }),
  component: () => <DocsPage {...findArticle(Route.useParams()._splat ?? "")!} />,
});
