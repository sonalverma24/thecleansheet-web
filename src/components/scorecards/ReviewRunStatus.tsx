"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MESSAGES } from "@/lib/analyser-x/copy";
import { track } from "@/lib/analytics";
import { DAILY_LIMIT_COPY, REVIEW_ERROR_MESSAGE, REVIEW_STEPS } from "@/lib/review-run";
import type { ReviewRunnerState } from "./useReviewRunner";
import UnratedNotice from "./UnratedNotice";

/* Progress, "which one did you mean?", "which product?" (a brand or a kind of product was searched, so nothing was analysed) and error states for useReviewRunner.
   `tone` picks the colours: "light" for white pages, "dark" for the teal /brands hero. */

const TONES = {
  light: { text: "#282828", muted: "#4a4a4a", accent: "#248179", track: "rgba(40,40,40,0.15)", option: "border-[#e5dfd6] hover:bg-[#e3f1ef]", err: "#c23d35" },
  dark: { text: "#ffffff", muted: "rgba(255,255,255,0.7)", accent: "#72cec8", track: "rgba(255,255,255,0.2)", option: "border-white/20 hover:bg-white/10", err: "#fec4c0" },
} as const;

interface Props {
  state: ReviewRunnerState;
  /** The person has said which product they mean: analyse exactly this, without offering saved ones again (`newAnalysis`). */
  onPick: (name: string) => void;
  /** Called when the popup for a product we do not rate is closed. */
  onDismiss?: () => void;
  tone?: keyof typeof TONES;
}

/** Today's new analyses are used up. The button only counts who wants more; nothing is sold. */
function DailyLimitNotice({ t }: { t: (typeof TONES)[keyof typeof TONES] }) {
  const [asked, setAsked] = useState(false);
  return (
    <div className="mt-4" role="status" aria-live="polite">
      <p className="text-[15px] font-semibold" style={{ color: t.text }}>{DAILY_LIMIT_COPY.title}</p>
      <p className="mt-1.5 text-[14px]" style={{ color: t.text }}>{DAILY_LIMIT_COPY.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link href="/products" className={`rounded-xl border px-4 py-3 text-[14px] transition-colors ${t.option}`} style={{ color: t.text }}>
          {DAILY_LIMIT_COPY.browse} <span aria-hidden style={{ color: t.accent }}>→</span>
        </Link>
        {asked ? (
          <p className="text-[14px]" style={{ color: t.muted }}>{DAILY_LIMIT_COPY.thanks}</p>
        ) : (
          <button
            type="button"
            onClick={() => { track("analysis_limit_want_more"); setAsked(true); }}
            className={`rounded-xl border px-4 py-3 text-[14px] transition-colors ${t.option}`}
            style={{ color: t.text }}
          >
            {DAILY_LIMIT_COPY.more}
          </button>
        )}
      </div>
    </div>
  );
}

/** Brings each new state into view: on a phone the box that started it is often at the foot of the screen, behind the tab bar or the keyboard. */
export default function ReviewRunStatus(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const { phase } = props.state;
  useEffect(() => {
    if (phase === "idle" || phase === "unrated") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [phase]);
  return (
    <div ref={ref} className="scroll-mt-[calc(var(--bar-h)+1rem)] scroll-mb-[calc(var(--tab-h)+1.5rem)] lg:scroll-mt-24">
      <Status {...props} />
    </div>
  );
}

function Status({
  state,
  onPick,
  onDismiss,
  tone = "light",
}: Props) {
  const t = TONES[tone];

  if (state.phase === "running") {
    return (
      <div className="mt-4" role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full animate-pulse flex-none" style={{ background: t.accent }} />
          <p className="text-[16px]" style={{ color: t.text }}>{REVIEW_STEPS[state.stepIdx]}…</p>
        </div>
        <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full" style={{ background: t.track }}>
          <div className="h-full transition-all duration-700" style={{ width: `${((state.stepIdx + 1) / REVIEW_STEPS.length) * 100}%`, background: t.accent }} />
        </div>
        <p className="mt-2 text-[14px] leading-[1.5]" style={{ color: t.muted }}>
          A product we haven’t analysed yet takes about a minute. We’ll open its analysis as soon as it’s ready.
        </p>
      </div>
    );
  }

  if (state.phase === "disambig") {
    return (
      <div className="mt-4">
        <p className="text-[12px] uppercase tracking-[0.12em]" style={{ color: t.accent }}>Which one did you mean?</p>
        <p className="mt-1.5 text-[14px]" style={{ color: t.text }}>
          “{state.query}” matches a few products. Pick the exact one so the analysis uses the right ingredient list.
        </p>
        <div className="mt-3 flex flex-col gap-2 max-w-xl">
          {state.options.map((o) => (
            <button
              key={o.name}
              type="button"
              onClick={() => onPick(o.name)}
              className={`text-left rounded-xl border px-4 py-3 text-[14px] transition-colors ${t.option}`}
              style={{ color: t.text }}
            >
              {o.name} <span aria-hidden style={{ color: t.accent }}>→</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (state.phase === "needs-product") {
    return (
      <div className="mt-4" role="status" aria-live="polite">
        <p className="text-[15px] font-semibold" style={{ color: t.text }}>{state.canAnalyse ? MESSAGES.savedMatches : MESSAGES.needsProduct(state.brand)}</p>
        <p className="mt-1.5 text-[14px]" style={{ color: t.text }}>{state.canAnalyse ? MESSAGES.savedMatchesHint : MESSAGES.needsProductHint(state.brand)}</p>
        {state.suggestions.length > 0 && (
          <>
            {!state.canAnalyse && <p className="mt-4 text-[12px]" style={{ color: t.muted }}>{MESSAGES.needsProductPick(state.brand)}</p>}
            <ul className="mt-2 flex flex-col gap-2 max-w-xl">
              {state.suggestions.map((p) => (
                <li key={p.slug}>
                  <Link href={`/analysis/${p.slug}`} className={`block rounded-xl border px-4 py-3 text-[14px] transition-colors ${t.option}`} style={{ color: t.text }}>
                    {p.name} <span aria-hidden style={{ color: t.accent }}>→</span>
                  </Link>
                </li>
              ))}
            </ul>
            {state.canAnalyse && (
              <button type="button" onClick={() => onPick(state.query)} className="mt-2 min-h-11 text-left text-[14px] underline underline-offset-4" style={{ color: t.text }}>
                {MESSAGES.savedMatchesNone(state.query)}
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  if (state.phase === "unrated") {
    // Keyed by the product, so a second search for another product opens its own popup.
    return <UnratedNotice key={state.productName} kind={state.unrated} productName={state.productName} brand={state.brand} onClose={onDismiss} />;
  }

  if (state.phase === "daily-limit") return <DailyLimitNotice t={t} />;

  if (state.phase === "error") {
    return (
      <p className="mt-4 text-[14px]" style={{ color: t.err }} role="alert">
        {REVIEW_ERROR_MESSAGE[state.error]}
      </p>
    );
  }

  return null;
}
