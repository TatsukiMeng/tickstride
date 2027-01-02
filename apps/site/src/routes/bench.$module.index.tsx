import { createFileRoute } from "@tanstack/react-router";
import { getSets } from "@/lib/site";
import { BenchPage } from "@/features/bench/module";
import { moduleName } from "@/features/bench/measure";
export const Route = createFileRoute("/bench/$module/")({
  loader: ({ params }) => getSets((s) => s.module === params.module),
  head: ({ params }) => ({ meta: [{ title: moduleName(params.module) + "实测 · Tickstride" }] }),
  component: () => <BenchPage sets={Route.useLoaderData()} />,
});
