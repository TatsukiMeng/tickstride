import { createFileRoute, notFound } from "@tanstack/react-router";
import { getSets } from "@/features/bench/model/catalog";
import { BenchPage } from "@/features/bench/view/module";
import { moduleName } from "@/features/bench/model/measure";
export const Route = createFileRoute("/bench/$module/")({
  loader: async ({ params }) => {
    const sets = await getSets((s) => s.module === params.module);
    if (!sets.length) throw notFound();
    return sets;
  },
  head: ({ params }) => ({ meta: [{ title: moduleName(params.module) + "实测 · Tickstride" }] }),
  component: () => <BenchPage sets={Route.useLoaderData()} />,
});
