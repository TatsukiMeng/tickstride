import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export function Disclosure({
  title,
  children,
  open,
  onOpenChange,
}: {
  title: ReactNode;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Collapsible className="border-t" open={open} onOpenChange={onOpenChange}>
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 py-4 text-left font-semibold hover:text-primary">
        {title}
        <ChevronDown className="size-4 shrink-0 transition-transform group-aria-expanded:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-4 pb-6">{children}</CollapsibleContent>
    </Collapsible>
  );
}
