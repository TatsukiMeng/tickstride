import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSummary } from "@/lib/site";
import { RunPage } from "@/features/bench/run";
export const Route = createFileRoute("/bench/$module/runs/$setId")({
  loader: async ({ params }) => {
    const set = await getSummary(params.setId);
    if (set.module !== params.module) throw notFound();
    return set;
  },
  head: ({ loaderData }) => ({ meta: [{ title: loaderData?.title + " · Tickstride 实测" }] }),
  component: () => <RunPage set={Route.useLoaderData()} />,
});
