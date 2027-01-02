import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useTarget, useFilters } from "@/shared/viewmodel/use-location";
import { targets } from "@/shared/model/catalog";
import { targetId } from "@/shared/model/content";
import { navItems, switchDocument } from "../model/navigation";

export function useHeader() {
  const target = useTarget();
  const { update } = useFilters();
  const pathname = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [shortcut, setShortcut] = useState("");
  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K");
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  function select(id: string) {
    const next = targets.find((t) => targetId(t) === id)!;
    const to = switchDocument(pathname, target, next);
    if (to) void navigate({ to });
    else void update({ build: next.build });
  }
  return {
    target,
    current: targetId(target),
    versions: targets.map((t) => ({ id: targetId(t), game: t.game, name: t.name, build: t.build })),
    select,
    items: navItems(target, pathname),
    open,
    shortcut,
    showSearch: () => setOpen(true),
    closeSearch: () => setOpen(false),
  };
}
