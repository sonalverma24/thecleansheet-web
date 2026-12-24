"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";
import { linkAction, openedAction } from "@/lib/product-page-actions";

/** Counts what readers open and follow on a product page, each kind once per visit. Draws nothing. It sends the layout and the colour, never who the
    reader is. The page itself stays a server component: this listens on the page's root (.pp). */
export function ProductPageTracking({ layout, rating }: { layout: "current" | "revamp"; rating: string }) {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const page = here.current?.closest<HTMLElement>(".pp");
    if (!page) return;
    const sent = new Set<string>();
    const send = (action: string | null) => {
      if (!action || sent.has(action)) return;
      sent.add(action);
      track("product_page_action", { action, layout, rating });
    };
    const onToggle = (e: Event) => {
      const row = e.target;
      if (!(row instanceof HTMLDetailsElement) || !row.open) return;
      const ids: string[] = [];
      for (let el: HTMLElement | null = row; el && el !== page; el = el.parentElement) if (el.id) ids.push(el.id);
      send(openedAction(ids));
    };
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (link) send(linkAction(link.getAttribute("href") ?? ""));
    };
    track("product_page_viewed", { layout, rating });
    // "toggle" does not bubble, so it is caught on the way down.
    page.addEventListener("toggle", onToggle, true);
    page.addEventListener("click", onClick);
    return () => { page.removeEventListener("toggle", onToggle, true); page.removeEventListener("click", onClick); };
  }, [layout, rating]);
  return <span ref={here} hidden />;
}
