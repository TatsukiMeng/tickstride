import { createFileRoute } from "@tanstack/react-router";
import { DocsIndex } from "@/features/docs/view/article";
export const Route = createFileRoute("/docs/")({
  component: () => <DocsIndex section="guide" />,
});
