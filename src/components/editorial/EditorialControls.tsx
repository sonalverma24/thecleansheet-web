"use client";

/* The small bit of behaviour an editorial analysis page needs: the "Open all / Close all" button, jump links that open the row they land on, and
   opening the row a URL hash points at. The markup is static HTML (see derma-co-bpo-body.ts), so this attaches to it by id and class. */

import { useEffect } from "react";

export function EditorialControls({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const rows = Array.from(root.querySelectorAll<HTMLDetailsElement>("details.row"));
    const btn = root.querySelector<HTMLButtonElement>("#toggleAll");
    const openRow = (id: string) => {
      const d = root.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
      if (d instanceof HTMLDetailsElement) d.open = true;
    };
    const sync = () => { if (btn) btn.textContent = rows.every((r) => r.open) ? "Close all" : "Open all"; };
    const onToggleAll = () => { const open = !rows.every((r) => r.open); rows.forEach((r) => { r.open = open; }); sync(); };
    const onClick = (e: Event) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='#'], a[data-open]");
      if (!a || !root.contains(a)) return;
      const id = a.dataset.open ?? a.getAttribute("href")?.slice(1);
      if (id) openRow(id);
    };
    btn?.addEventListener("click", onToggleAll);
    rows.forEach((r) => r.addEventListener("toggle", sync));
    root.addEventListener("click", onClick);
    if (location.hash) openRow(location.hash.slice(1));
    return () => {
      btn?.removeEventListener("click", onToggleAll);
      rows.forEach((r) => r.removeEventListener("toggle", sync));
      root.removeEventListener("click", onClick);
    };
  }, [rootId]);
  return null;
}
