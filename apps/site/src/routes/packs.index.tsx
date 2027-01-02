import { createFileRoute } from "@tanstack/react-router";
import { Packs } from "@/features/packs/view/packs";
export const Route = createFileRoute("/packs/")({
  head: () => ({ meta: [{ title: "整合包 · Tickstride" }] }),
  component: Packs,
});
