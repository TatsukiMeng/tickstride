import { createFileRoute } from "@tanstack/react-router";
import { DocsPage } from "@/features/docs/article";
import { articles, useTarget } from "@/lib/site";
export const Route = createFileRoute("/config")({
  component: () => <DocsPage page={articles.find((a) => a.id)!} target={useTarget()} />,
});
