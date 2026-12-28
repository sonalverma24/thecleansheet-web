"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReviewRunStatus from "@/components/scorecards/ReviewRunStatus";
import { useReviewRunner } from "@/components/scorecards/useReviewRunner";
import type { TypeaheadSuggestion } from "@/lib/product-suggest";
import { MIN_TYPEAHEAD_CHARS } from "@/lib/product-suggest";
import { useTypingPlaceholder } from "./HomeMotion";

const PLACEHOLDER = "What do you plan to buy next?";
const TYPEAHEAD_DELAY_MS = 150;

/** Products we have already analysed that match what has been typed (/api/product-suggestions). Empty while nothing useful has been typed. */
function useTypeahead(query: string, enabled: boolean): TypeaheadSuggestion[] {
  const [found, setFound] = useState<{ q: string; list: TypeaheadSuggestion[] }>({ q: "", list: [] });
  const q = query.trim();
  const active = enabled && q.replace(/\s/g, "").length >= MIN_TYPEAHEAD_CHARS;

  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/product-suggestions?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((d: { suggestions?: TypeaheadSuggestion[] }) => setFound({ q, list: d.suggestions ?? [] }))
        .catch(() => {}); // aborted, or offline: the search still works without suggestions
    }, TYPEAHEAD_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, active]);

  // Until the answer for this text arrives, keep showing the last one only if it still fits (typing on narrows it; deleting does not).
  if (!active) return [];
  return found.q === q || q.toLowerCase().startsWith(found.q.toLowerCase()) ? found.list : [];
}

/** Shows the brand above the name only when the name does not already start with it. */
const brandLabel = (s: TypeaheadSuggestion): string | null =>
  s.brand && !s.name.toLowerCase().startsWith(s.brand.toLowerCase()) ? s.brand : null;

export default function HeroSearch({ stacked = false }: { /** Keep the phone layout (input, then a full-width button) at every width, for narrow cards. */ stacked?: boolean }) {
  const router = useRouter();
  const { state, run, reset, busy } = useReviewRunner();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false); // Escape, or a pick: hidden until the text changes
  const [active, setActive] = useState(-1);
  // Types the question out once on load, then it stays.
  const placeholder = useTypingPlaceholder(PLACEHOLDER, !focused && !query && !busy);

  const suggestions = useTypeahead(query, !busy);
  const open = focused && !dismissed && !busy && suggestions.length > 0;
  const listId = useId();
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const pick = (s: TypeaheadSuggestion) => {
    setDismissed(true);
    setQuery(s.name);
    router.push(`/analysis/${s.slug}`);
  };

  return (
    <div>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!query.trim()) return inputRef.current?.focus(); // nothing typed yet: show where to type
          if (open && active >= 0 && suggestions[active]) return pick(suggestions[active]);
          setDismissed(true);
          void run(query);
        }}
        className={`flex flex-col gap-2.5 ${stacked ? "" : "md:flex-row md:items-center md:gap-3 md:border md:border-[#248179] md:rounded-[14px] md:py-2 md:pl-[18px] md:pr-2 md:max-w-[540px] md:bg-white md:transition-shadow md:duration-300 md:focus-within:shadow-[0_0_0_4px_rgba(36,129,121,0.35)]"}`}
      >
        <div className={`relative flex items-center gap-2.5 h-[52px] px-3.5 border border-[#248179] rounded-[14px] bg-white transition-shadow duration-300 focus-within:shadow-[0_0_0_4px_rgba(36,129,121,0.35)] ${stacked ? "" : "md:focus-within:shadow-none md:flex-1 md:h-auto md:border-0 md:rounded-none md:px-0 md:bg-transparent"}`}>
          <span aria-hidden className={`text-[#248179] text-[18px] transition-transform duration-300 ${focused ? "scale-125 -rotate-12" : ""}`}>⌕</span>
          <input
            ref={inputRef}
            name="q"
            type="text"
            enterKeyHint="search"
            autoCorrect="off" // brand names get "corrected" on phones
            autoCapitalize="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDismissed(false);
              setActive(-1);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (!open) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((i) => (i + 1) % suggestions.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
              } else if (e.key === "Escape") {
                e.preventDefault();
                setDismissed(true);
              }
            }}
            disabled={busy}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
            autoComplete="off"
            aria-label="Search a product or paste a product link"
            placeholder={focused ? PLACEHOLDER : placeholder}
            className="flex-1 min-w-0 border-0 outline-none h-full md:h-[44px] text-[17px] md:text-[16px] text-[#282828] bg-transparent placeholder:text-[#6f6965] disabled:opacity-60"
          />
          {open && (
            <div
              className={`absolute z-40 left-0 right-0 top-full mt-1.5 rounded-[14px] border border-[#e4dcd6] bg-white shadow-[0_12px_32px_rgba(40,40,40,0.12)] overflow-hidden text-left ${stacked ? "" : "md:-left-[18px] md:mt-3.5"}`}
            >
              <p className="px-4 pt-3 pb-1 text-[13px] font-semibold text-[#6f6965]">Already analysed</p>
              <ul id={listId} role="listbox" aria-label="Products we have already analysed" className="pb-1.5">
                {suggestions.map((s, i) => {
                  const brand = brandLabel(s);
                  return (
                    <li
                      key={s.slug}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === active}
                      onMouseDown={(e) => e.preventDefault()} // keep focus in the box so the click lands
                      onMouseEnter={() => setActive(i)}
                      onClick={() => pick(s)}
                      className={`flex items-center gap-3 min-h-[52px] px-4 py-2 cursor-pointer ${i === active ? "bg-[#eef6f5]" : ""}`}
                    >
                      <span className="flex-1 min-w-0">
                        {brand && <span className="block text-[13px] text-[#6f6965] truncate">{brand}</span>}
                        <span className="block text-[16px] text-[#282828] truncate">{s.name}</span>
                      </span>
                      <span aria-hidden className="text-[#248179] text-[14px]">→</span>
                    </li>
                  );
                })}
              </ul>
              <p className="px-4 py-2 border-t border-[#f0ebe7] text-[13px] text-[#6f6965]">
                Not listed? Press <span className="font-semibold text-[#248179]">Check the evidence</span> to analyse it.
              </p>
            </div>
          )}
        </div>
        <button
          type="submit"
          disabled={busy}
          className={`h-[52px] w-full rounded-lg bg-[#248179] hover:bg-[#1d6b64] hover:shadow-[0_8px_22px_rgba(36,129,121,0.35)] hover:-translate-y-px active:scale-[0.98] disabled:opacity-60 text-white text-[16px] font-bold whitespace-nowrap transition-[background-color,transform,box-shadow] ${stacked ? "" : "md:w-auto md:h-auto md:px-[18px] md:py-3"}`}
        >
          {busy ? "Analysing…" : "Check the evidence"}
        </button>
      </form>
      <ReviewRunStatus
        state={state}
        onDismiss={reset}
        onPick={(name) => {
          setQuery(name);
          void run(name, { newAnalysis: true });
        }}
      />
    </div>
  );
}
