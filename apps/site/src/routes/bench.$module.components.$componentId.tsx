import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSets } from "@/lib/site";
import { ComponentPage } from "@/features/worldgen/component";
import info from "../../content/worldgen.json";
export const Route = createFileRoute("/bench/$module/components/$componentId")({
  loader: async ({ params }) => {
    const item = info.components.find((c) => c.id === params.componentId);
    if (params.module !== info.id || !item) throw notFound();
    const sets = await getSets(
      (s) =>
        s.module === info.id &&
        (s.component === item.id ||
          (item.queries && (s.kind === "queries" || s.scenario === "sites")) === true),
    );
    return { id: item.id, title: item.title, sets };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.title + " · 世界生成实测 · Tickstride" }],
  }),
  component: () => <ComponentPage {...Route.useLoaderData()} />,
});
