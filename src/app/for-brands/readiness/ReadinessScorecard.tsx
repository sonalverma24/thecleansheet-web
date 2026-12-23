"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { AREAS, PRODUCT_TYPES, QUESTIONS, READINESS_DISCLAIMER, SCORED, scoreReadiness, type Answers, type ReadinessResult } from "@/lib/scorecards/brand-readiness";
import QuestionScreen from "@/components/scorecard/QuestionScreen";
import { campaign, postJson, type EmailState } from "@/components/scorecard/client";
import ReadinessResultView from "./ReadinessResultView";

/* The Claim Readiness Score: details first, then one question per screen, then the result in place.
   The result has no address of its own: page addresses reach our analytics, and this one would be private.
   Analytics gets the question number only, never an answer, a score or an email. */

const FIELD = "w-full rounded-lg border border-[#C9C3BA] bg-white px-3.5 py-3 text-[16px] text-[#262525] outline-none focus:border-[#248179] focus:ring-2 focus:ring-[#248179]/25";
const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;

type Lead = { name: string; email: string; brand: string; productType: string; phone: string; marketing: boolean; source: string };
type Step = "details" | "questions" | "result";

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-[#262525]">{label}{hint && <span className="font-normal text-[#6B6868]"> {hint}</span>}</span>
      {children}
    </label>
  );
}

export default function ReadinessScorecard() {
  const [step, setStep] = useState<Step>("details");
  const [lead, setLead] = useState<Lead | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<ReadinessResult | null>(null);
  const [email, setEmail] = useState<EmailState>("sending");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  // Each new screen starts at its heading, for the eye and for a screen reader.
  useEffect(() => {
    if (step === "details") return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, index]);

  async function begin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "");
    const details: Lead = {
      name: text("name"), email: text("email"), brand: text("brand"), productType: text("productType"), phone: text("phone"),
      marketing: f.get("marketing") === "on", source: campaign(),
    };
    setBusy(true);
    setError("");
    try {
      const { ok, status, data } = await postJson("brand/start", details);
      if (!ok && status < 500) { setError(data.error || "Please check your details and try again."); return; }
      setId(ok ? data.id : null);
    } catch {
      setId(null); // Offline or a server fault: they can still answer, and the details are sent again at the end.
    } finally {
      setBusy(false);
    }
    setLead(details);
    setStep("questions");
    track("brand_scorecard_start");
  }

  async function finish(all: Answers) {
    setResult(scoreReadiness(all));
    setStep("result");
    track("brand_scorecard_complete");
    try {
      const { ok, data } = await postJson("brand/complete", { id, lead, answers: all });
      if (ok) setId(data.id);
      setEmail(ok && data.emailed ? "sent" : "failed");
    } catch {
      setEmail("failed");
    }
  }

  function choose(value: string) {
    const q = QUESTIONS[index];
    const all = { ...answers, [q.id]: value };
    setAnswers(all);
    track("brand_scorecard_question", { number: index + 1 });
    if (index + 1 < QUESTIONS.length) setIndex(index + 1);
    else void finish(all);
  }

  if (step === "result" && result && lead) {
    return <ReadinessResultView result={result} brand={lead.brand} to={lead.email} email={email} id={id} headingRef={heading} />;
  }

  if (step === "questions") {
    const q = QUESTIONS[index];
    const area = "area" in q ? AREAS.find((a) => a.id === q.area)?.name : "About your plans (not scored)";
    return (
      <QuestionScreen id={q.id} text={q.text} section={area ?? ""} options={q.options} chosen={answers[q.id]} index={index} total={QUESTIONS.length}
        headingRef={heading} onChoose={choose} onBack={() => setIndex(index - 1)} />
    );
  }

  return (
    <div className="bg-[#F9F8F7]">
      <div className="mx-auto grid max-w-[1160px] gap-8 px-5 py-8 md:grid-cols-[1.05fr_1fr] md:gap-16 md:px-6 md:py-16">
        <div>
          <p className="mb-3 text-[15px] text-[#1D5550]">The Claim Readiness Score</p>
          <h1 className="mb-4 text-[36px] leading-[1.05] text-[#262525] [text-wrap:balance] md:mb-6 md:text-[56px]" style={DISPLAY}>Could you back every claim on your pack?</h1>
          <p className="mb-5 max-w-[520px] text-[16px] leading-relaxed text-black/70 md:text-[18px]">
            Answer {QUESTIONS.length} questions about one product. See which evidence you have, what is missing, and what to fix first.
          </p>
          <p className="text-[15px] text-[#262525]">Free. About 4 minutes. No documents needed.</p>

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

        <form onSubmit={begin} className="self-start rounded-2xl border border-[#E5DFD6] bg-white p-5 md:p-8">
          <h2 className="mb-5 text-[24px] text-[#262525]" style={DISPLAY}>Where should we send your score?</h2>
          <div className="space-y-4">
            <Field label="Your name"><input name="name" required maxLength={80} autoComplete="name" className={FIELD} /></Field>
            <Field label="Work email"><input name="email" type="email" required maxLength={254} autoComplete="email" className={FIELD} /></Field>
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
          {error && <p role="alert" className="mt-4 text-[14px] text-[#B3261E]">{error}</p>}
          <button type="submit" disabled={busy} className="focus-ring mt-6 min-h-[52px] w-full rounded-lg bg-[#248179] px-6 text-[16px] font-semibold text-white transition-colors hover:bg-[#1D5550] disabled:opacity-60">
            {busy ? "Starting…" : "Check my readiness"}
          </button>
          <p className="mt-4 text-[13px] leading-relaxed text-[#5E5B5B]">
            We save these details when you start and email you the result. By starting, you confirm that you are 18 or over. See our <Link href="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.
          </p>
        </form>

        <p className="text-[13px] leading-relaxed text-[#5E5B5B] md:col-span-2">{READINESS_DISCLAIMER}</p>
      </div>
    </div>
  );
}
