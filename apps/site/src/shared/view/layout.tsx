import type { ComponentProps } from "react";
import { cn } from "cn";

export function PageWidth({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("mx-auto w-[calc(100%_-_2*var(--gutter))] max-w-[1440px]", className)}
      {...props}
    />
  );
}
export function SectionTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 [&>a]:whitespace-nowrap max-sm:[&>a]:text-sm",
        className,
      )}
      {...props}
    />
  );
}
export function Note({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("mt-2.5 text-sm leading-relaxed text-muted-foreground xl:text-base", className)}
      {...props}
    />
  );
}
export function Facts({ className, ...props }: ComponentProps<"dl">) {
  return (
    <dl
      className={cn(
        "grid divide-y border-y text-sm leading-relaxed [overflow-wrap:anywhere] [&>div]:grid [&>div]:gap-1 [&>div]:py-3 [&_dt]:text-muted-foreground [&_dd]:font-medium sm:[&>div]:grid-cols-[9rem_1fr] sm:[&>div]:gap-5",
        className,
      )}
      {...props}
    />
  );
}
