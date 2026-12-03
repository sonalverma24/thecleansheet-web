"use client";

import { useEffect, useState } from "react";

/* The sticky side index on /education. Lists the library sections in the same
   order as the hero (most content first) and marks the one in view. */

type Entry = { id: string; label: string; count: number };

export default function EducationIndex({ entries }: { entries: Entry[] }) {
  const [active, setActive] = useState(entries[0]?.id);

  useEffect(() => {
    const els = entries.map((e) => document.getElementById(e.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (items) => {
        const visible = items.filter((i) => i.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [entries]);

  return (
    <nav aria-label="On this page" className="sticky top-28">
      <p className="text-[11px] uppercase mb-4" style={{ letterSpacing: "0.14em", color: "#8E8B8B" }}>The library</p>
      <ol className="flex flex-col">
        {entries.map((e, i) => {
          const on = e.id === active;
          return (
            <li key={e.id}>
              <a
                href={`#${e.id}`}
                aria-current={on ? "true" : undefined}
                className="group flex items-baseline gap-3 py-2.5 border-l-2 pl-4 transition-colors"
                style={{ borderColor: on ? "#248179" : "rgba(40,40,40,0.1)" }}
              >
                <span className="text-[11px] tabular-nums" style={{ color: on ? "#248179" : "#A7A5A5" }}>{String(i + 1).padStart(2, "0")}</span>
                <span className="flex-1 text-[14.5px] leading-tight" style={{ color: on ? "#262525" : "#767373" }}>{e.label}</span>
                <span className="text-[12px] tabular-nums" style={{ color: "#A7A5A5" }}>{e.count.toLocaleString("en-IN")}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
