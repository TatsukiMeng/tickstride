import { createFileRoute, notFound } from "@tanstack/react-router";
import { findArticle } from "@/features/docs/model/find";
import { DocsPage } from "@/features/docs/view/article";
import { source } from "@/features/docs/model/source";
export const Route = createFileRoute("/docs/$")({
  loader: async ({ params }) => {
    const info = findArticle(params._splat ?? "");
    if (!info) throw notFound();
    await source.getPage(info.page.path)!.preload();
    return info;
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.page.title + " · Tickstride" }] }),
  component: () => <DocsPage {...Route.useLoaderData()} />,
});
