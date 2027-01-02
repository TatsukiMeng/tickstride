import { createFileRoute } from "@tanstack/react-router";
import { getSets } from "@/lib/site";
import { Pack } from "@/features/packs/pack";
export const Route = createFileRoute("/packs/$packId/$version")({
  loader: ({ params }) =>
    getSets((s) => s.pack?.id === params.packId && s.pack.version === params.version),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.[0].pack?.title + " " + loaderData?.[0].pack?.version + " · Tickstride",
      },
    ],
  }),
  component: () => <Pack sets={Route.useLoaderData()} />,
});
