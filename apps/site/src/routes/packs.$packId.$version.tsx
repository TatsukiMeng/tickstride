import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSets } from "@/features/bench/model/catalog";
import { Pack } from "@/features/packs/view/pack";
export const Route = createFileRoute("/packs/$packId/$version")({
  loader: async ({ params }) => {
    const sets = await getSets(
      (s) => s.pack?.id === params.packId && s.pack.version === params.version,
    );
    if (!sets.length) throw notFound();
    return sets;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.[0].pack?.title + " " + loaderData?.[0].pack?.version + " · Tickstride",
      },
    ],
  }),
  component: () => <Pack sets={Route.useLoaderData()} />,
});
