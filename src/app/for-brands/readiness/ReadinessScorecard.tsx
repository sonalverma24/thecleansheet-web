"use client";

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import { AREAS, PRODUCT_TYPES, QUESTIONS, READINESS_DISCLAIMER, READINESS_PATH, SCORED, scoreReadiness } from "@/lib/scorecards/brand-readiness";
import QuestionScreen from "@/components/scorecard/QuestionScreen";
import { GateStage, WorkingStage } from "@/components/scorecard/ScoreStage";
import { campaign } from "@/components/scorecard/client";
import { useScorecard } from "@/components/scorecard/useScorecard";
import css from "@/components/scorecard/scorecard.module.css";
import ReadinessResultView from "./ReadinessResultView";

/* The Claim Readiness Score: details, one question per screen, a sign-in, then the result in place (useScorecard).
   The result has no address of its own: page addresses reach our analytics, and this one would be private. */

const FIELD = "w-full rounded-lg border border-[#C9C3BA] bg-white px-3.5 py-3 text-[16px] text-[#262525] outline-none focus:border-[#248179] focus:ring-2 focus:ring-[#248179]/25";
const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;

type Lead = { name: string; brand: string; productType: string; phone: string; marketing: boolean; source: string };

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-[#262525]">{label}{hint && <span className="font-normal text-[#6B6868]"> {hint}</span>}</span>
      {children}
    </label>
  );
}

const count = () => QUESTIONS.length;

export default function ReadinessScorecard() {
  const s = useScorecard<Lead>({ audience: "brand", path: READINESS_PATH, event: "brand_scorecard", count });

  function begin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    s.begin({ name: text("name"), brand: text("brand"), productType: text("productType"), phone: text("phone"), marketing: f.get("marketing") === "on", source: campaign() });
  }

  if (s.step === "result" && s.done) {
    return <ReadinessResultView result={scoreReadiness(s.done.answers)} brand={String(s.done.lead.brand ?? "")} to={s.done.to} email={s.email} id={s.done.id} headingRef={s.heading} />;
  }
  if (s.step === "gate") return <GateStage areas={AREAS} onSignIn={s.signIn} onRestart={s.restart} headingRef={s.heading} />;
  if (s.step === "working") return <WorkingStage />;

  if (s.step === "questions") {
    const q = QUESTIONS[s.index];
    const area = "area" in q ? AREAS.find((a) => a.id === q.area)?.name : "About your plans (not scored)";
    return (
      <QuestionScreen id={q.id} text={q.text} section={area ?? ""} options={q.options} chosen={s.answers[q.id]} index={s.index} total={QUESTIONS.length}
        headingRef={s.heading} onChoose={(v) => s.choose(q.id, v)} onBack={s.back} />
    );
  }

  return (
    <div className={`${css.page} overflow-x-clip bg-white`}>
      <div className="mx-auto grid max-w-[1200px] gap-9 px-5 py-8 sm:px-8 md:grid-cols-[1.35fr_1fr] md:gap-16 md:py-16 lg:px-12">
        <div>
          <p className="mb-3 text-[15px] text-[#1D5550]">The Claim Readiness Score</p>
          <h1 className="-ml-[0.03em] font-display font-light text-[clamp(50px,14.6vw,96px)] leading-[0.92] tracking-[-0.05em] text-ink-950 md:text-[clamp(60px,7.9vw,112px)]">
            <span className={css.line}><span>Could you</span></span>{" "}
            <span className={css.line}><span>back <span className="text-teal-600">every</span></span></span>{" "}
            <span className={css.line}><span className="text-teal-600">claim?</span></span>
          </h1>
          <p className="mb-4 mt-6 max-w-[520px] text-[16px] leading-relaxed text-black/70 md:text-[18px]">
            Answer {QUESTIONS.length} questions about one product. See which evidence you have, what is missing, and what to fix first.
          </p>
          <p className="text-[15px] text-[#262525]">Free, about 4 minutes, no documents needed.{!s.user && " You’ll sign in at the end to see your score."}</p>

          <div className="mt-10 hidden max-w-[520px] md:block">
            <h2 className="mb-2 text-[22px] text-[#262525]" style={DISPLAY}>What it looks at</h2>
            <ul className="divide-y divide-black/10 border-y border-black/10 text-[15px] text-black/75">
              {AREAS.map((a) => (
                <li key={a.id} className="flex justify-between gap-4 py-2.5"><span>{a.name}</span><span className="text-[#5E5B5B]">{SCORED.filter((q) => q.area === a.id).length} questions</span></li>
              ))}
            </ul>
            <p className="mt-3 text-[14px] leading-relaxed text-[#5E5B5B]">
              Built from the five areas and 20 gates in <Link href="/standard" className="text-[#1D5550] underline underline-offset-4">our standard</Link>.
            </p>
          </div>
        </div>

        <form onSubmit={begin} className="self-start rounded-[20px] bg-teal-50 p-5 md:p-8">
          <h2 className="mb-5 text-[24px] text-[#262525]" style={DISPLAY}>Which product are you checking?</h2>
          <div className="space-y-4">
            <Field label="Your name"><input name="name" required maxLength={80} autoComplete="name" className={FIELD} /></Field>
            <Field label="Brand"><input name="brand" required maxLength={80} autoComplete="organization" className={FIELD} /></Field>
            <Field label="Product type">
              <select name="productType" required defaultValue="" className={FIELD}>
                <option value="" disabled>Choose one</option>
                {PRODUCT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Phone" hint="(optional)"><input name="phone" type="tel" maxLength={24} autoComplete="tel" className={FIELD} /></Field>
            <label className="flex items-start gap-3 text-[14px] leading-snug text-black/75">
              <input name="marketing" type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#248179]" />
              Also email me occasional advice on evidence and claims. I can stop this at any time.
            </label>
          </div>
          {s.error && <p role="alert" className="mt-4 text-[14px] text-[#B3261E]">{s.error}</p>}
          <button type="submit" className="focus-ring mt-6 min-h-[52px] w-full rounded-lg bg-[#248179] px-6 text-[16px] font-semibold text-white transition-colors hover:bg-[#1D5550] disabled:opacity-60">
            Start the questions
          </button>
          <p className="mt-4 text-[13px] leading-relaxed text-[#5E5B5B]">
            We save these details with your answers after the last question. If you don’t sign in, we delete them after 7 days. See our <Link href="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.
          </p>
        </form>

        <p className="text-[13px] leading-relaxed text-[#5E5B5B] md:col-span-2">{READINESS_DISCLAIMER}</p>
      </div>
    </div>
  );
}
