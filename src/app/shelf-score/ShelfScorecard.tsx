"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import QuestionScreen from "@/components/scorecard/QuestionScreen";
import { campaign, postJson, type EmailState } from "@/components/scorecard/client";
import { track } from "@/lib/analytics";
import { SHELF_AREAS, SHELF_DISCLAIMER, scoreShelf, shelfQuestions, type ShelfAnswers, type ShelfResult } from "@/lib/scorecards/shelf-score";
import ShelfResultView from "./ShelfResultView";

/* The Smart Shelf Score: an email they can skip, one question per screen, then the result in place.
   Skipping keeps everything in this browser. Analytics gets the question number only, never an answer, a
   score or an email. */

const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;

type Lead = { email: string; newsletter: boolean; source: string };

export default function ShelfScorecard({ stats }: { stats: { products: number; brands: number; ingredients: number } }) {
  const [step, setStep] = useState<"email" | "questions" | "result">("email");
  const [lead, setLead] = useState<Lead | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<ShelfAnswers>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<ShelfResult | null>(null);
  const [email, setEmail] = useState<EmailState>("skipped");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  // Each new screen starts at its heading, for the eye and for a screen reader.
  useEffect(() => {
    if (step === "email") return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, index]);

  function begin(details: Lead | null) {
    setLead(details);
    setStep("questions");
    track("shelf_score_start", { email: details ? "given" : "skipped" });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const details: Lead = { email: String(f.get("email") ?? ""), newsletter: f.get("newsletter") === "on", source: campaign() };
    setBusy(true);
    setError("");
    try {
      const { ok, status, data } = await postJson("shopper/start", details);
      if (!ok && status < 500) { setError(data.error || "Please check your email address and try again."); return; }
      setId(ok ? data.id : null);
    } catch {
      setId(null); // Offline or a server fault: they can still answer, and the email is sent again at the end.
    } finally {
      setBusy(false);
    }
    begin(details);
  }

  async function finish(all: ShelfAnswers) {
    setResult(scoreShelf(all));
    setStep("result");
    track("shelf_score_complete");
    if (!lead) return;
    setEmail("sending");
    try {
      const { ok, data } = await postJson("shopper/complete", { id, lead, answers: all });
      setEmail(ok && data.emailed ? "sent" : "failed");
    } catch {
      setEmail("failed");
    }
  }

  const questions = shelfQuestions(answers);

  if (step === "result" && result) return <ShelfResultView result={result} to={lead?.email ?? ""} email={email} headingRef={heading} />;

  if (step === "questions") {
    const q = questions[index];
    const section = "area" in q ? SHELF_AREAS.find((a) => a.id === q.area)?.name ?? "" : "About you (not scored)";
    const choose = (value: string) => {
      const all = { ...answers, [q.id]: value };
      setAnswers(all);
      track("shelf_score_question", { number: index + 1 });
      if (index + 1 < shelfQuestions(all).length) setIndex(index + 1);
      else void finish(all);
    };
    return (
      <QuestionScreen id={q.id} text={q.text} section={section} options={q.options} chosen={answers[q.id]} index={index} total={questions.length}
        headingRef={heading} onChoose={choose} onBack={() => setIndex(index - 1)} />
    );
  }

  return (
    <div className="bg-[#F9F8F7]">
      <div className="mx-auto grid max-w-[1160px] gap-8 px-5 py-8 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-16 md:px-6 md:py-20">
        <div>
          <p className="mb-3 text-[15px] text-[#1D5550]">The Smart Shelf Score</p>
          <h1 className="mb-4 text-[36px] leading-[1.05] text-[#262525] [text-wrap:balance] md:mb-6 md:text-[56px]" style={DISPLAY}>Are you buying the proof, or the promise?</h1>
          <p className="mb-5 max-w-[520px] text-[16px] leading-relaxed text-black/70 md:text-[18px]">
            Answer 12 quick questions to see how well you shop for skincare, and the one habit to change first.
          </p>
          <p className="text-[15px] text-[#262525]">Free. About 2 minutes.</p>
          {stats.products > 0 && (
            <p className="mt-6 hidden max-w-[520px] border-t border-black/10 pt-5 text-[15px] leading-relaxed text-black/70 md:block">
              From the team that has analysed {stats.products.toLocaleString("en-IN")} products from {stats.brands.toLocaleString("en-IN")} brands and explained {stats.ingredients.toLocaleString("en-IN")} ingredients.
            </p>
          )}
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-[#E5DFD6] bg-white p-5 md:p-8">
          <h2 className="mb-5 text-[24px] text-[#262525]" style={DISPLAY}>Want a copy of your score?</h2>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-medium text-[#262525]">Email</span>
            <input name="email" type="email" required maxLength={254} autoComplete="email"
              className="w-full rounded-lg border border-[#C9C3BA] bg-white px-3.5 py-3 text-[16px] text-[#262525] outline-none focus:border-[#248179] focus:ring-2 focus:ring-[#248179]/25" />
          </label>
          <label className="mt-4 flex items-start gap-3 text-[14px] leading-snug text-black/75">
            <input name="newsletter" type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#248179]" />
            Also send me The Clean Sheet newsletter. I can unsubscribe at any time.
          </label>
          {error && <p role="alert" className="mt-4 text-[14px] text-[#B3261E]">{error}</p>}
          <button type="submit" disabled={busy} className="focus-ring mt-6 min-h-[52px] w-full rounded-lg bg-[#248179] px-6 text-[16px] font-semibold text-white transition-colors hover:bg-[#1D5550] disabled:opacity-60">
            {busy ? "Starting…" : "Get my score"}
          </button>
          <button type="button" onClick={() => begin(null)} disabled={busy} className="focus-ring mt-2 min-h-[48px] w-full text-[15px] text-[#1D5550] underline underline-offset-4">
            Skip, just show my score
          </button>
          <p className="mt-3 text-[13px] leading-relaxed text-[#5E5B5B]">
            With an email, we save your answers and send you the result. Please give one only if you are 18 or over. If you skip, we save nothing you answer. See our <Link href="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.
          </p>
        </form>

        <p className="text-[13px] leading-relaxed text-[#5E5B5B] md:col-span-2">{SHELF_DISCLAIMER}</p>
      </div>
    </div>
  );
}
