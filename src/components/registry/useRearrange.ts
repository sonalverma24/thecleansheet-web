"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/* The product grid's one large movement: when a filter, a search or a sort changes the list, the products that stay travel from their old place to
   their new one, and the ones that join rise in. Places are read from layout (offsetLeft / offsetTop), not from the screen, so scrolling between two
   changes never looks like movement. Only what can be seen is animated, and nothing moves for people who ask for less motion. */

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Place = { x: number; y: number };

/** Give the returned ref to the grid; each child carries `data-id`. `order` is the list's identity: the move plays when it changes. */
export function useRearrange<T extends HTMLElement>(order: string) {
  const grid = useRef<T>(null);
  const places = useRef<Map<string, Place> | null>(null);

  useIsoLayoutEffect(() => {
    const el = grid.current;
    if (!el) {
      places.current = new Map(); // the list was emptied: whatever comes next is new
      return;
    }
    const before = places.current;
    const now = read(el);
    places.current = now;
    if (!before || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const top = el.getBoundingClientRect().top;
    let joined = 0;
    for (const child of el.children as HTMLCollectionOf<HTMLElement>) {
      const to = now.get(child.dataset.id ?? "");
      if (!to || !child.animate) continue;
      const inView = (y: number) => top + y > -child.offsetHeight && top + y < window.innerHeight;
      if (!inView(to.y)) continue;
      const from = before.get(child.dataset.id!);
      if (from && inView(from.y)) {
        const dx = from.x - to.x;
        const dy = from.y - to.y;
        if (dx || dy) child.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 480, easing: EASE });
      } else {
        child.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], {
          duration: 360, easing: EASE, delay: Math.min(joined++, 8) * 25, fill: "backwards",
        });
      }
    }
  }, [order]);

  // A resize or a turned phone moves every card without the list changing: remember the new places, so the next change starts from them.
  useEffect(() => {
    const onResize = () => {
      if (grid.current) places.current = read(grid.current);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return grid;
}

function read(el: HTMLElement): Map<string, Place> {
  const out = new Map<string, Place>();
  for (const c of el.children as HTMLCollectionOf<HTMLElement>) if (c.dataset.id) out.set(c.dataset.id, { x: c.offsetLeft, y: c.offsetTop });
  return out;
}
