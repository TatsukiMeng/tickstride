import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSets } from "@/features/bench/model/catalog";
import { RunPage } from "@/features/bench/view/run";
export const Route = createFileRoute("/bench/$module/runs/$setId")({
  loader: async ({ params }) => {
    const [set] = await getSets((s) => s.module === params.module && s.id === params.setId);
    if (!set) throw notFound();
    return set;
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.title + " · Tickstride 实测" }] }),
  component: () => <RunPage set={Route.useLoaderData()} />,
});
