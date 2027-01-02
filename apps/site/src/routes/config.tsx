import { createFileRoute } from "@tanstack/react-router";
import { DocsIndex } from "@/features/docs/view/article";
export const Route = createFileRoute("/config")({
  component: () => <DocsIndex section="config" />,
});
