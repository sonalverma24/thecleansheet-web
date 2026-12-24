"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { RatingDot } from "@/components/scorecards/RatingDot";
import type { MarkerName } from "@/components/scorecards/pill-palette";
import { FILTER_LABELS, type Facets, type FilterKey, type RegistryFilters } from "@/lib/registry-filters";
import css from "./products.module.css";

/* The filters of the /products list: the four ratings as circles to press, and a menu for each other group (Product type, Brand, Price, and Key active with
   Suitable for under "More"). On phones the menus become one sheet. Every choice carries a live count, so none of them is a dead end. */

type OnToggle = (key: FilterKey, value: string) => void;
const FIND_FROM = 14; // a list longer than this gets a box to find a choice in it

const MARKER: Record<string, MarkerName | null> = { Green: "green", Yellow: "yellow", Red: "red", Grey: null };

/** The ratings, as circles. Several can be on at once. */
export function RatingFilter({ options, chosen, onToggle }: { options: Facets["standing"]; chosen: string[]; onToggle: OnToggle }) {
  return (
    <div role="group" aria-label={FILTER_LABELS.standing} className="flex items-center">
      {Object.keys(MARKER).map((name) => {
        const count = options.find((o) => o.value === name)?.count ?? 0;
        const on = chosen.includes(name);
        return (
          <button
            key={name}
            type="button"
            aria-pressed={on}
            aria-label={`${name === "Grey" ? "Grey, not rated" : name}: ${count} ${count === 1 ? "product" : "products"}`}
            title={name === "Grey" ? "Not rated" : name}
            disabled={count === 0 && !on}
            onClick={() => onToggle("standing", name)}
            className={`inline-flex h-11 min-w-10 max-[359px]:min-w-8 items-center justify-center gap-2 rounded-full px-2 max-[359px]:px-1 sm:px-3 text-[15px] tabular-nums transition-[background-color,scale] duration-100 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-[#248179] disabled:opacity-35 ${
              on ? "bg-[#282828] text-white" : "text-[#282828] hover:bg-[#f1ede7]"
            }`}
          >
            <RatingDot marker={MARKER[name]} size={14} decorative />
            <span className="hidden sm:inline">{count}</span>
          </button>
        );
      })}
    </div>
  );
}

/** One group's choices as a tick list. */
export function OptionList({ name, options, chosen, onToggle }: { name: FilterKey; options: Facets[FilterKey]; chosen: string[]; onToggle: OnToggle }) {
  const [find, setFind] = useState("");
  const wanted = find.trim().toLowerCase();
  const list = wanted ? options.filter((o) => o.value.toLowerCase().includes(wanted)) : options;
  return (
    <div>
      {options.length >= FIND_FROM && (
        <input
          type="search"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          aria-label={`Find in ${FILTER_LABELS[name]}`}
          placeholder={name === "brand" ? "Find a brand" : "Find"}
          className="mb-2 h-11 w-full rounded-lg border border-[#d8d1c7] bg-white px-3 text-[16px] text-[#282828] outline-none placeholder:text-[#6f6965] focus:border-[#248179]"
        />
      )}
      <ul>
        {list.map((o) => {
          const on = chosen.includes(o.value);
          return (
            <li key={o.value}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 transition-colors duration-100 hover:bg-[#f1ede7] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#248179]">
                <input type="checkbox" checked={on} onChange={() => onToggle(name, o.value)} className="h-[18px] w-[18px] flex-none accent-[#248179]" />
                <span className={`min-w-0 flex-1 text-[16px] leading-[1.3] text-[#282828] ${on ? "font-semibold" : ""}`}>{o.value}</span>
                <span className="text-[14px] tabular-nums text-[#6f6965]">{o.count}</span>
              </label>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-2 py-3 text-[15px] text-[#4a4a4a]">Nothing called &ldquo;{find.trim()}&rdquo; here.</li>}
      </ul>
    </div>
  );
}

/** A button in the filter bar that opens the choices of one group, or of several. Closes on Escape, on a press outside, and when the focus leaves it. */
export function FilterMenu({ label, groups, facets, filters, onToggle }: { label: string; groups: FilterKey[]; facets: Facets; filters: RegistryFilters; onToggle: OnToggle }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const shown = groups.filter((k) => facets[k].length > 0);
  const chosen = groups.reduce((n, k) => n + filters[k].length, 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  if (!shown.length) return null;
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[15px] transition-[background-color,scale] duration-100 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#248179] ${
          chosen ? "bg-[#e3f1ef] font-semibold text-[#1d6b64]" : open ? "bg-[#f1ede7] text-[#282828]" : "text-[#282828] hover:bg-[#f1ede7]"
        }`}
      >
        {label}
        {chosen > 0 && <span className="tabular-nums">{chosen}<span className="sr-only"> chosen</span></span>}
        <ChevronDown aria-hidden size={16} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={id} className={`${css.menu} absolute left-0 top-full z-30 mt-2 max-h-[min(440px,calc(100vh-220px))] overflow-y-auto overscroll-contain rounded-[14px] border border-[#e5dfd6] bg-white p-3 shadow-[0_2px_4px_rgba(40,40,40,0.06),0_20px_48px_rgba(40,40,40,0.14)] ${shown.length > 1 ? "grid w-[560px] grid-cols-2 gap-4" : "w-[300px]"}`}>
          {shown.map((k) => (
            <div key={k} role="group" aria-label={FILTER_LABELS[k]}>
              {shown.length > 1 && <p className="px-2 pb-1 text-[15px] font-semibold text-[#282828]">{FILTER_LABELS[k]}</p>}
              <OptionList name={k} options={facets[k]} chosen={filters[k]} onToggle={onToggle} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const SHEET_GROUPS: FilterKey[] = ["category", "brand", "price", "active", "suitability"];

/** The phone sheet. A native modal dialog: it keeps the focus inside, closes on Escape, and gives the focus back to the button that opened it. */
export function FilterSheet({ facets, filters, onToggle, onClear, onClose, resultCount, activeCount }: {
  facets: Facets;
  filters: RegistryFilters;
  onToggle: OnToggle;
  onClear: () => void;
  onClose: () => void;
  resultCount: number;
  activeCount: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Which groups start open is settled once: taking the last tick off a group must not close it under the visitor's thumb.
  const [startOpen] = useState(() => new Set(SHEET_GROUPS.filter((k, i) => i === 0 || filters[k].length > 0)));

  // close() hands the focus back to the Filters button at once; the parent then takes the sheet away without waiting for the browser's `close` event.
  const close = () => {
    dialog.current?.close();
    onClose();
  };

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <dialog ref={dialog} aria-label="Filters" onClose={onClose} className={`${css.sheet} bg-white text-[#282828]`}>
      <div className="flex h-full flex-col">
        <div className="flex h-16 flex-none items-center justify-between border-b border-[#e5dfd6] px-5">
          <h2 className="font-display font-light text-[26px]">Filters</h2>
          <button type="button" onClick={close} className="-mr-2 inline-flex h-11 items-center px-2 text-[16px] font-semibold text-[#1d6b64]">Close</button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5">
          {SHEET_GROUPS.filter((k) => facets[k].length > 0).map((k) => (
            <details key={k} open={startOpen.has(k)} className="group border-b border-[#e5dfd6]">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[18px] [&::-webkit-details-marker]:hidden">
                <span>{FILTER_LABELS[k]}{filters[k].length > 0 && <span className="ml-2 font-semibold text-[#1d6b64]">{filters[k].length}</span>}</span>
                <ChevronDown aria-hidden size={20} className="transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="pb-4"><OptionList name={k} options={facets[k]} chosen={filters[k]} onToggle={onToggle} /></div>
            </details>
          ))}
        </div>
        <div className="flex flex-none items-center gap-3 border-t border-[#e5dfd6] px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClear} disabled={activeCount === 0} className="h-12 px-3 text-[16px] font-semibold text-[#1d6b64] disabled:text-[#8a837d]">Clear all</button>
          <button type="button" onClick={close} className="h-12 flex-1 rounded-lg bg-[#248179] text-[16px] font-semibold tabular-nums text-white transition-[background-color,scale] duration-100 active:scale-[0.98]">
            Show {resultCount} {resultCount === 1 ? "product" : "products"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
