"use client";

import Link from "next/link";
import { useState, type Ref } from "react";
import ScoreSummary from "@/components/scorecard/ScoreSummary";
import type { EmailState } from "@/components/scorecard/client";
import { track } from "@/lib/analytics";
import { SHELF_DISCLAIMER, SHELF_TIERS, type ShelfResult } from "@/lib/scorecards/shelf-score";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/site-links";

const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;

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

export default function ShelfResultView({ result: r, to, email, headingRef }: { result: ShelfResult; to: string; email: EmailState; headingRef: Ref<HTMLHeadingElement> }) {
  const tier = SHELF_TIERS[r.tier];
  return (
    <div className="bg-[#F9F8F7] px-5 py-8 md:px-6 md:py-16">
      <div className="mx-auto max-w-[1000px]">
        <ScoreSummary title="Your Smart Shelf Score" overall={r.overall} tier={tier.name} opening={tier.opening} areas={r.areas} email={email} to={to} headingRef={headingRef} />

        <section className="mt-10 rounded-2xl border border-[#E5DFD6] bg-white p-5 md:mt-14 md:p-8">
          <p className="text-[15px] text-[#5E5B5B]">
            {r.strongest && <>Your strongest area is {r.strongest.toLowerCase()}. </>}
            {r.habit ? "The one habit to change first:" : "You gave the strongest answer to every question."}
          </p>
          <h2 className="mt-2 text-[28px] leading-tight text-[#262525] md:text-[36px]" style={DISPLAY}>{r.habit?.title ?? "Pass one habit on to a friend."}</h2>
          {r.habit && <p className="mt-3 max-w-[640px] text-[16px] leading-relaxed text-black/75 md:text-[17px]">{r.habit.how}</p>}

          <div className="mt-6 border-t border-black/10 pt-6">
            <Link href={tier.action.href} onClick={() => track("shelf_score_action", { action: "main" })}
              className="focus-ring inline-flex min-h-[52px] items-center justify-center rounded-lg bg-[#248179] px-6 text-[16px] font-semibold text-white transition-colors hover:bg-[#1D5550]">
              {tier.action.label}
            </Link>
            <p className="mt-3 text-[14px] leading-relaxed text-[#5E5B5B]">{tier.action.note}</p>
            {r.tier === "proof-first" && (
              <p className="mt-2 text-[15px]"><a href={WHATSAPP_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="text-[#1D5550] underline underline-offset-4">Join our shoppers’ community</a></p>
            )}
          </div>
        </section>

        <ul className="mt-8 divide-y divide-black/10 border-y border-black/10">
          {r.extras.map((x) => (
            <li key={x.href} className="py-4">
              <Link href={x.href} onClick={() => track("shelf_score_action", { action: "guide" })} className="text-[17px] text-[#1D5550] underline underline-offset-4">{x.label}</Link>
              <p className="mt-1 text-[14px] text-[#5E5B5B]">{x.note}</p>
            </li>
          ))}
        </ul>

        <div className="mt-8"><ShareButton text={`I’m a ${tier.name}: ${r.overall} out of 100 on the Smart Shelf Score. How well do you shop?`} /></div>
        <p className="mt-8 text-[13px] leading-relaxed text-[#5E5B5B]">{SHELF_DISCLAIMER}</p>
      </div>
    </div>
  );
}
