"use client";

/* Takes the reader back to the search box at the top, ready to type. There is one search on the
   page on purpose: a second one would also pick up a search waiting after sign-in and run it twice.
   Without scripts it is an ordinary link to the box. */

import type { ReactNode } from "react";

export const SEARCH_ID = "check";

export default function CheckLink({ className, children }: { className: string; children: ReactNode }) {
  return (
    <a
      href={`#${SEARCH_ID}`}
      className={className}
      onClick={(e) => {
        const box = document.getElementById(SEARCH_ID);
        const input = box?.querySelector<HTMLInputElement>("input[name=q]");
        if (!box || !input) return;
        e.preventDefault();
        input.focus({ preventScroll: true }); // in the tap itself, or a phone will not open its keyboard
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        box.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
      }}
    >
      {children}
    </a>
  );
}
