import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSets } from "@/features/bench/model/catalog";
import { ComponentPage } from "@/features/worldgen/view/component";
import { components, covers } from "@/features/worldgen/model/components";

export const Route = createFileRoute("/bench/$module/components/$componentId")({
  loader: async ({ params }) => {
    const item = components.find((c) => c.id === params.componentId);
    if (params.module !== "worldgen" || !item) throw notFound();
    const sets = await getSets((s) => covers(item, s));
    return { item, sets };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.item.title + " · 世界生成实测 · Tickstride" }],
  }),
  component: () => <ComponentPage {...Route.useLoaderData()} />,
});
