import { createFileRoute } from "@tanstack/react-router";
import { getSets } from "@/features/bench/model/catalog";
import { BenchPage } from "@/features/bench/view/module";
export const Route = createFileRoute("/bench/")({
  loader: () => getSets((s) => s.module === "worldgen"),
  head: () => ({ meta: [{ title: "性能实测 · Tickstride" }] }),
  component: () => <BenchPage sets={Route.useLoaderData()} />,
});
