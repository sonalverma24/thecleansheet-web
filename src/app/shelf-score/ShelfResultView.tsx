"use client";

import Link from "next/link";
import { useState, type Ref } from "react";
import { ScoreStage } from "@/components/scorecard/ScoreStage";
import type { Done } from "@/components/scorecard/useScorecard";
import type { EmailState } from "@/components/scorecard/client";
import { track } from "@/lib/analytics";
import { SHELF_DISCLAIMER, SHELF_TIERS, type ShelfResult } from "@/lib/scorecards/shelf-score";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/site-links";

/* Shares the name of the tier and the score, nothing else. */
function ShareButton({ text }: { text: string }) {
  const [note, setNote] = useState("");
  const url = "https://thecleansheet.in/shelf-score?utm_source=share&utm_campaign=shelf_score";

  async function share() {
    track("shelf_score_action", { action: "share" });
    try {
      if (navigator.share) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setNote("Copied. Paste it anywhere.");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setNote("Your browser didn’t allow that.");
    }
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button type="button" onClick={share} className="focus-ring min-h-[48px] rounded-lg border border-[#248179] px-5 text-[15px] font-semibold text-[#1D5550] transition-colors hover:bg-[#EDF8F7]">Share my score</button>
      <span role="status" className="text-[14px] text-[#5E5B5B]">{note}</span>
    </span>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

/* How this score compares with their last one, said plainly whichever way it went. */
export function progressNote(now: number, before: { overall: number; at: string } | null): string | undefined {
  if (!before) return undefined;
  const change = now - before.overall;
  if (change === 0) return `The same as on ${day(before.at)}.`;
  return `${Math.abs(change)} ${Math.abs(change) === 1 ? "point" : "points"} ${change > 0 ? "up" : "down"} from ${before.overall} on ${day(before.at)}.`;
}

export default function ShelfResultView({ result: r, done, email, headingRef, onRetake }: { result: ShelfResult; done: Done; email: EmailState; headingRef: Ref<HTMLHeadingElement>; onRetake: () => void }) {
  const tier = SHELF_TIERS[r.tier];
  return (
    <div className="bg-white">
      <ScoreStage title="Your Smart Shelf Score" overall={r.overall} tier={tier.name} opening={tier.opening} areas={r.areas} email={email} to={done.to} note={progressNote(r.overall, done.previous)} headingRef={headingRef} />

      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 md:py-24 lg:px-12">
        <section>
          <p className="text-[16px] text-ink-700">
            {r.strongest && <>Your strongest area is {r.strongest.toLowerCase()}. </>}
            {r.habit ? "The one habit to change first:" : "You gave the strongest answer to every question."}
          </p>
          <h2 className="mt-3 max-w-[960px] font-display font-light text-[42px] leading-[1] tracking-[-0.035em] text-ink-950 [text-wrap:balance] md:text-[clamp(60px,7vw,96px)]">{r.habit?.title ?? "Pass one habit on to a friend."}</h2>
          <div className="mt-7 grid gap-8 md:mt-10 md:grid-cols-2 md:gap-16">
            <p className="max-w-[520px] text-[18px] leading-relaxed text-ink-800 md:text-[20px]">{r.habit?.how}</p>
            <div>
              <Link href={tier.action.href} onClick={() => track("shelf_score_action", { action: "main" })}
                className="focus-ring inline-flex min-h-[56px] w-full items-center justify-center rounded-lg bg-teal-600 px-8 text-[16px] font-bold text-white transition-colors hover:bg-teal-700 sm:w-auto">
                {tier.action.label}
              </Link>
              <p className="mt-3 max-w-[420px] text-[14px] leading-relaxed text-ink-700">{tier.action.note}</p>
              {r.tier === "proof-first" && (
                <p className="mt-2 text-[15px]"><a href={WHATSAPP_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="text-teal-700 underline underline-offset-4">Join our shoppers’ community</a></p>
              )}
            </div>
          </div>
        </section>

        <ul className="mt-12 border-t border-ink-300 md:mt-20">
          {r.extras.map((x) => (
            <li key={x.href} className="border-b border-ink-300">
              <Link href={x.href} onClick={() => track("shelf_score_action", { action: "guide" })} className="focus-ring group block py-6">
                <span className="font-display font-light text-[24px] leading-tight text-ink-950 transition-colors group-hover:text-teal-600 md:text-[32px]">{x.label}</span>
                <span className="mt-1 block text-[15px] text-ink-700">{x.note}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ShareButton text={`I’m a ${tier.name}: ${r.overall} out of 100 on the Smart Shelf Score. How well do you shop?`} />
          <button type="button" onClick={onRetake} className="focus-ring min-h-[44px] text-[15px] text-teal-700 underline underline-offset-4">Take it again</button>
        </div>
        <p className="mt-4 text-[15px] text-ink-700">Try the habit for a month, then come back to see if your score moves.</p>
        <p className="mt-8 text-[13px] leading-relaxed text-ink-700">{SHELF_DISCLAIMER}</p>
      </div>
    </div>
  );
}
