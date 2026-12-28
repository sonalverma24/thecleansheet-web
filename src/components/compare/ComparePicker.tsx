"use client";

/* Where the Compare tab lands: choose a type, tap two to four products, press Compare in the bar at the foot. Only one type is listed at a
   time, so a mix can never be picked by accident. Changing type starts a new list; the old picks come back if you return to it. */

import Image from "next/image";
import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Check, Plus } from "lucide-react";
import { RatingDot } from "@/components/scorecards/RatingDot";
import { NoPhoto } from "@/components/registry/NoPhoto";
import { COMPARE_MAX } from "@/lib/compare-group";
import type { ChoiceGroup } from "@/lib/compare-choices";
import { isTileRoute, tileImage } from "@/lib/tile-image";
import { CompareTray } from "./CompareTray";

const TYPES_SHOWN = 8;
const ITEMS_SHOWN = 24;
const MORE = "inline-flex min-h-[44px] items-center px-1 text-[16px] font-bold text-teal-700 underline decoration-1 underline-offset-4 hover:decoration-2";
const plain = (s: string) => s.toLowerCase().replace(/['’]/g, "");

export default function ComparePicker({ groups, start }: { groups: ChoiceGroup[]; start: string | null }) {
  const { user, loading } = useAuth();
  const first = groups.find((g) => g.items.some((i) => i.slug === start));
  const [type, setType] = useState((first ?? groups[0]).type);
  const [picks, setPicks] = useState<Record<string, string[]>>(first && start ? { [first.type]: [start] } : {});
  const [allTypes, setAllTypes] = useState(() => groups.findIndex((g) => g.type === type) >= TYPES_SHOWN);
  const [allItems, setAllItems] = useState(false);
  const [find, setFind] = useState("");

  const group = groups.find((g) => g.type === type) ?? groups[0];
  const picked = picks[type] ?? [];
  const full = picked.length >= COMPARE_MAX;
  const typed = plain(find).split(/\s+/).filter(Boolean);
  const matches = group.items.filter((i) => { const text = plain(`${i.brand} ${i.name}`); return typed.every((w) => text.includes(w)); });
  const shown = allItems || typed.length ? matches : matches.slice(0, ITEMS_SHOWN);
  const toggle = (slug: string) => {
    if (!picked.includes(slug) && full) return;
    setPicks({ ...picks, [type]: picked.includes(slug) ? picked.filter((s) => s !== slug) : [...picked, slug] });
  };

  return (
    <>
      <h2 className="mt-10 font-display text-[26px] font-light leading-[1.15] tracking-[-0.02em] md:mt-14 md:text-[30px]">1. What are you choosing between?</h2>
      <div role="group" aria-label="Product type" className="mt-4 flex flex-wrap gap-2">
        {(allTypes ? groups : groups.slice(0, TYPES_SHOWN)).map((g) => (
          <button
            key={g.type}
            type="button"
            aria-pressed={g.type === type}
            onClick={() => { setType(g.type); setFind(""); setAllItems(false); }}
            className={`min-h-[44px] rounded-full border px-4 text-[15px] transition-colors ${g.type === type ? "border-teal-600 bg-teal-600 font-bold text-white" : "border-ink-300 bg-white text-ink-950 hover:border-teal-600"}`}
          >
            {g.type} <span className={g.type === type ? "text-white" : "text-ink-700"}>{g.items.length}</span>
          </button>
        ))}
        {!allTypes && groups.length > TYPES_SHOWN && <button type="button" className={MORE} onClick={() => setAllTypes(true)}>More types</button>}
      </div>

      <div className="mt-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mt-12">
        <div>
          <h2 className="font-display text-[26px] font-light leading-[1.15] tracking-[-0.02em] md:text-[30px]">2. Pick two to four</h2>
          <p role="status" className="mt-1.5 text-[16px] text-ink-700">
            {full ? `That’s ${COMPARE_MAX}, the most we can compare. Remove one to swap it.` : picked.length === 0 ? "Tap a product to add it." : picked.length === 1 ? "1 picked. Add at least one more." : `${picked.length} picked. Press Compare, or add another.`}
          </p>
          {!loading && !user && <p className="mt-1 text-[16px] text-ink-700">You’ll sign in (it’s free) to see the result.</p>}
        </div>
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          aria-label={`Find a product in ${type}`}
          placeholder="Find by brand or name"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="h-12 w-full rounded-lg border border-ink-300 bg-white px-4 text-[16px] text-ink-950 placeholder:text-ink-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 sm:w-[280px]"
        />
      </div>

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => {
          const on = picked.includes(p.slug);
          const src = tileImage(p.slug, p.image);
          return (
            <li key={p.slug}>
              <button
                type="button"
                aria-pressed={on}
                aria-disabled={(!on && full) || undefined}
                onClick={() => toggle(p.slug)}
                className={`flex h-full w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-[border-color,background-color,box-shadow] ${on ? "border-teal-600 bg-teal-50 shadow-[inset_0_0_0_1px_var(--color-teal-600)]" : full ? "cursor-not-allowed border-ink-200 bg-white" : "border-ink-200 bg-white hover:border-teal-600"}`}
              >
                <span className="relative size-[72px] flex-none overflow-hidden rounded-md bg-white">
                  {src ? <Image src={src} alt="" fill sizes="72px" unoptimized={isTileRoute(src)} className="object-contain" /> : <NoPhoto brand={p.brand} name={p.name} size="small" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14px] text-ink-700"><RatingDot marker={p.marker} size={11} /><span className="truncate">{p.brand}</span></span>
                  <span className="mt-0.5 line-clamp-2 text-[15px] font-bold leading-[1.3] text-ink-950">{p.name}</span>
                </span>
                <span aria-hidden className={`inline-flex size-7 flex-none items-center justify-center rounded-full border ${on ? "border-teal-600 bg-teal-600 text-white" : full ? "border-ink-200 text-ink-300" : "border-ink-300 text-ink-700"}`}>
                  {on ? <Check size={16} strokeWidth={3} /> : <Plus size={16} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {matches.length === 0 && <p className="mt-2 text-[16px] text-ink-700">No analysed product here matches “{find.trim()}”. Try another spelling, or another type above.</p>}
      {shown.length < matches.length && <button type="button" className={`${MORE} mt-4`} onClick={() => setAllItems(true)}>Show all {matches.length}</button>}

      <CompareTray
        items={picked.flatMap((s) => { const p = group.items.find((i) => i.slug === s); return p ? [{ ...p, id: p.slug }] : []; })}
        type={type}
        onRemove={toggle}
        onClearAll={() => setPicks({ ...picks, [type]: [] })}
      />
      {picked.length > 0 && <div className="h-20" />}
    </>
  );
}
