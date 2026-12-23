"use client";

import Link from "next/link";
import { useState, type Ref } from "react";
import { track } from "@/lib/analytics";
import { READINESS_DISCLAIMER, TIERS, openingFor, type Gap, type ReadinessResult } from "@/lib/scorecards/brand-readiness";
import ScoreSummary from "@/components/scorecard/ScoreSummary";
import { postJson, type EmailState } from "@/components/scorecard/client";
import { WHATSAPP_FOUNDER_COMMUNITY_URL } from "@/lib/site-links";

const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;
const BUTTON = "focus-ring inline-flex min-h-[52px] items-center justify-center rounded-lg bg-[#D6FF3E] px-6 text-center text-[15px] font-semibold text-[#262525] transition-opacity hover:opacity-90 disabled:opacity-60";
const FIRST = 3;

function CallButton({ id }: { id: string | null }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  const mail = <a className="underline underline-offset-4" href="mailto:hello@thecleansheet.in?subject=Claim%20Readiness%20call">hello@thecleansheet.in</a>;

  async function ask() {
    track("brand_scorecard_action", { action: "call" });
    setState("busy");
    try {
      const res = await postJson("brand/call", { id });
      setState(res.ok ? "sent" : "failed");
    } catch {
      setState("failed");
    }
  }

  if (state === "sent") return <p role="status" className="text-[16px] text-white">Request sent. We’ll email you to set a time.</p>;
  if (!id || state === "failed") return <p role="status" className="text-[16px] text-white">To set up a call, email {mail}.</p>;
  return <button type="button" onClick={ask} disabled={state === "busy"} className={BUTTON}>{state === "busy" ? "Sending…" : "Ask for a 20-minute call"}</button>;
}

function GapItem({ gap, n }: { gap: Gap; n: number }) {
  return (
    <li className="flex gap-4 py-4">
      <span className="w-6 shrink-0 text-[20px] leading-tight text-[#248179]" style={DISPLAY}>{n}</span>
      <div>
        {gap.priority && <p className="mb-1 text-[14px] font-semibold text-[#1D5550]">Resolve this before anything else</p>}
        <p className="text-[16px] leading-snug text-[#262525]">{gap.need}</p>
        <p className="mt-1 text-[14px] leading-snug text-[#5E5B5B]">
          {gap.status === "missing" ? "Missing or not sure" : "Partly in place"}. Relates to: {gap.gates.join(", ")}
        </p>
      </div>
    </li>
  );
}

export default function ReadinessResultView({ result: r, brand, to, email, id, headingRef }: {
  result: ReadinessResult; brand: string; to: string; email: EmailState; id: string | null; headingRef: Ref<HTMLHeadingElement>;
}) {
  const tier = TIERS[r.tier];
  const [all, setAll] = useState(false);
  // With no email to fall back on, the page is their only copy, so it shows everything.
  const showAll = all || email === "failed";
  const shown = showAll ? r.gaps : r.gaps.slice(0, FIRST);
  const pilot = () => {
    track("brand_scorecard_action", { action: "pilot" });
    window.dispatchEvent(new Event("openCertifyForm"));
  };

  return (
    <div className="bg-[#F9F8F7] px-5 py-8 md:px-6 md:py-16">
      <div className="mx-auto max-w-[1000px]">
        <ScoreSummary title={`Claim Readiness Score for ${brand}`} overall={r.overall} tier={tier.name} opening={openingFor(r)} areas={r.areas} email={email} to={to} headingRef={headingRef} />

        <section className="mt-10 rounded-2xl border border-[#E5DFD6] bg-white p-5 md:mt-14 md:p-8">
          <h2 className="text-[26px] text-[#262525] md:text-[32px]" style={DISPLAY}>{r.gaps.length ? "What to fix first" : "No gaps in your answers"}</h2>
          <p className="mt-2 max-w-[680px] text-[16px] leading-relaxed text-black/75">{r.advice}</p>
          {shown.length > 0 && <ol className="mt-3 divide-y divide-black/10">{shown.map((g, i) => <GapItem key={g.id} gap={g} n={i + 1} />)}</ol>}
          {!showAll && r.gaps.length > FIRST && (
            <button type="button" onClick={() => setAll(true)} className="focus-ring mt-2 min-h-[44px] text-[15px] font-semibold text-[#1D5550] underline underline-offset-4">
              Show the full checklist ({r.gaps.length})
            </button>
          )}
        </section>

        <section className="mt-6 flex flex-col gap-6 rounded-2xl bg-[#1D5550] p-6 md:flex-row md:items-center md:justify-between md:gap-12 md:p-10">
          <div className="max-w-[560px]">
            <h2 className="text-[26px] leading-tight text-white md:text-[32px]" style={{ ...DISPLAY, color: "#fff" }}>
              {tier.action === "community" && "Build the file alongside other founders"}
              {tier.action === "call" && "Talk through what the standard asks for"}
              {tier.action === "pilot" && "Have one product assessed in the founding pilot"}
            </h2>
            <p className="mt-2 text-[15px] leading-relaxed text-white/85">
              {tier.action === "community" && "Compare notes on testing, claims and documentation in our founder community."}
              {tier.action === "call" && "We explain the requirements and the process. To stay independent, we don’t advise on how to fix your file."}
              {tier.action === "pilot" && "There is no certification fee during the pilot. Any external testing and its cost is agreed with you first. Applying does not guarantee a certification decision."}
            </p>
          </div>
          <div className="shrink-0">
            {tier.action === "community" && <a href={WHATSAPP_FOUNDER_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("brand_scorecard_action", { action: "community" })} className={BUTTON}>Join the founder community</a>}
            {tier.action === "call" && <CallButton id={id} />}
            {tier.action === "pilot" && <button type="button" onClick={pilot} className={BUTTON}>Apply for the founding pilot</button>}
          </div>
        </section>

        <p className="mt-6 text-[15px] text-black/75">
          {r.exploring ? "Still exploring? " : "Want the detail behind each gate? "}
          <Link href="/standard" className="text-[#1D5550] underline underline-offset-4">Read the full standard</Link>
        </p>
        <p className="mt-6 text-[13px] leading-relaxed text-[#5E5B5B]">{READINESS_DISCLAIMER}</p>
      </div>
    </div>
  );
}
