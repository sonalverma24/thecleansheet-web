"use client";

import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import ReviewRunStatus from "@/components/scorecards/ReviewRunStatus";
import { ProductRequestForm } from "@/components/scorecards/ProductRequestForm";
import type { ReviewRunnerState } from "@/components/scorecards/useReviewRunner";
import css from "./products.module.css";

/* The one search box of /products. Typing filters the list below as you type; when the product is not there, or a link was pasted, the same box
   offers to analyse it. Enter does the obvious thing: go to the matches when there are some, analyse when there are none. */

export type SearchOutcome =
  | { kind: "idle" }
  /** Something was typed and the list has matches (`count`, before any filter). */
  | { kind: "matches"; count: number }
  /** Nothing in the list matches, or a link was pasted: the next step is an analysis. */
  | { kind: "none"; link: boolean };

const MIN_TO_ANALYSE = 3;

export default function ProductSearch({
  query,
  onQuery,
  outcome,
  intro,
  state,
  busy,
  onAnalyse,
  onDismiss,
  onGoToResults,
}: {
  query: string;
  onQuery: (q: string) => void;
  outcome: SearchOutcome;
  /** The line under the empty box. */
  intro: string;
  state: ReviewRunnerState;
  busy: boolean;
  onAnalyse: (text: string, opts?: { newAnalysis?: boolean }) => void;
  onDismiss: () => void;
  onGoToResults: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [requesting, setRequesting] = useState(false);
  const text = query.trim();
  const canAnalyse = text.length >= MIN_TO_ANALYSE;

  return (
    <div>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text) return input.current?.focus();
          if (outcome.kind === "matches") {
            input.current?.blur(); // puts the phone keyboard away, so the matches can be seen
            onGoToResults();
          } else if (canAnalyse) onAnalyse(text);
        }}
        className={`${css.search} flex items-center gap-3 sm:gap-4`}
      >
        <Search aria-hidden strokeWidth={1.75} className="h-6 w-6 sm:h-7 sm:w-7 flex-none text-[#248179]" />
        <input
          ref={input}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off" // brand names get "corrected" on phones
          autoCapitalize="off"
          spellCheck={false}
          value={query}
          disabled={busy}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              onQuery("");
            }
          }}
          aria-label="Search products by name, brand or ingredient, or paste a product link"
          aria-describedby="product-search-help"
          placeholder="Product, brand or link"
          className="h-16 sm:h-20 flex-1 min-w-0 border-0 bg-transparent text-[22px] sm:text-[32px] tracking-[-0.01em] text-[#282828] outline-none placeholder:text-[#6f6965] disabled:opacity-60"
        />
        {query && !busy && (
          <button
            type="button"
            onClick={() => {
              onQuery("");
              input.current?.focus();
            }}
            aria-label="Clear search"
            className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-[#4a4a4a] transition-[background-color,scale] duration-100 hover:bg-[#f1ede7] hover:text-[#282828] active:scale-[0.92]"
          >
            <X aria-hidden size={22} />
          </button>
        )}
      </form>

      <div id="product-search-help" aria-live="polite" className="mt-2 min-h-11">
        {busy ? null : outcome.kind === "none" && canAnalyse ? (
          <div key="none" className={`${css.settle} mt-5 flex flex-col gap-5 rounded-[18px] bg-[#174039] p-6 sm:p-8 text-white md:flex-row md:items-center md:justify-between md:gap-10`}>
            <div className="min-w-0">
              <p className="font-display font-light text-[28px] sm:text-[36px] leading-[1.08] tracking-[-0.02em] text-balance break-words">
                {outcome.link ? "Ready to analyse this link." : <>We haven&rsquo;t analysed &ldquo;{text}&rdquo; yet.</>}
              </p>
              <p className="mt-2 text-[16px] leading-[1.55] text-[#d5e8e5]">It&rsquo;s free and takes about a minute. You&rsquo;ll need to be signed in.</p>
            </div>
            <div className="flex flex-none flex-col items-start gap-1">
              <button
                type="button"
                onClick={() => onAnalyse(text)}
                className="inline-flex min-h-12 items-center rounded-lg bg-[#d6ff3e] px-6 text-[16px] font-semibold text-[#282828] transition-[background-color,scale] duration-100 hover:bg-[#e3ff72] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d6ff3e]"
              >
                Analyse it now
              </button>
              <button type="button" onClick={() => setRequesting(true)} className="inline-flex min-h-11 items-center text-[15px] text-white underline decoration-1 underline-offset-4 hover:decoration-2">
                Or ask us to do it
              </button>
            </div>
          </div>
        ) : outcome.kind === "matches" && canAnalyse ? (
          <p className="flex min-h-11 flex-wrap items-center gap-x-2 text-[16px] text-[#4a4a4a]">
            Not the one you have?
            <button type="button" onClick={() => onAnalyse(text, { newAnalysis: true })} className="inline-flex min-h-11 max-w-full items-center text-left font-semibold text-[#1d6b64] underline decoration-1 underline-offset-4 hover:decoration-2">
              <span className="truncate">Analyse &ldquo;{text}&rdquo;</span>
            </button>
          </p>
        ) : (
          <p className="flex min-h-11 items-center text-[16px] leading-[1.5] text-[#4a4a4a]">{intro}</p>
        )}
      </div>

      <ReviewRunStatus
        state={state}
        onDismiss={onDismiss}
        onPick={(name) => {
          onQuery(name);
          onAnalyse(name, { newAnalysis: true });
        }}
      />
      {requesting && <ProductRequestForm defaultProductName={outcome.kind === "none" && outcome.link ? "" : text} onClose={() => setRequesting(false)} />}
    </div>
  );
}
