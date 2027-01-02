import { createFileRoute } from "@tanstack/react-router";
import { DocsPage } from "@/features/docs/article";
import { articles, useTarget } from "@/lib/site";
export const Route = createFileRoute("/docs/")({
  component: () => (
    <DocsPage page={articles.find((a) => a.slug === "guide/install")!} target={useTarget()} />
  ),
});
