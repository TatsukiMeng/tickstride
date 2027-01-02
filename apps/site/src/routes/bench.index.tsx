import { createFileRoute } from "@tanstack/react-router";
import { getSets } from "@/lib/site";
import { BenchPage } from "@/features/bench/module";
export const Route = createFileRoute("/bench/")({
  loader: () => getSets((s) => s.module === "worldgen"),
  head: () => ({ meta: [{ title: "性能实测 · Tickstride" }] }),
  component: () => <BenchPage sets={Route.useLoaderData()} />,
});
