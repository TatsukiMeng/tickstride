import { Fragment, type ComponentProps } from "react";
import { Link } from "@tanstack/react-router";
import { Link2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useTarget } from "../viewmodel/use-location";
import { useCopy } from "../viewmodel/use-copy";
import { destination } from "../model/url";
import { targets } from "../model/catalog";

export function Links({ path, ...props }: { path: string } & ComponentProps<"a">) {
  const target = useTarget();
  const { to, search } = destination(path, target === targets[0] ? undefined : target.build);
  return <Link to={to} search={search} {...props} />;
}

export function Copy({ text, label = "复制链接" }: { text?: string; label?: string }) {
  const { copy, message } = useCopy(text);
  return (
    <Button variant="ghost" size="sm" onClick={copy}>
      {message === "已复制" ? (
        <Check data-icon="inline-start" />
      ) : (
        <Link2 data-icon="inline-start" />
      )}
      <span aria-live="polite">{message || label}</span>
    </Button>
  );
}

export function Crumbs({ items }: { items: [string, string?][] }) {
  return (
    <div className="mt-4 mb-5 flex items-center justify-between gap-2 lg:my-7">
      <Breadcrumb aria-label="当前位置">
        <BreadcrumbList className="sm:gap-3">
          {items.map(([label, path], i) => (
            <Fragment key={i}>
              {i > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {path ? (
                  <BreadcrumbLink render={<Links path={path} />}>{label}</BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
      <Copy />
    </div>
  );
}
