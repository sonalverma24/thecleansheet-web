"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import QuestionScreen from "@/components/scorecard/QuestionScreen";
import { GateStage, WorkingStage } from "@/components/scorecard/ScoreStage";
import { campaign } from "@/components/scorecard/client";
import { useScorecard } from "@/components/scorecard/useScorecard";
import css from "@/components/scorecard/scorecard.module.css";
import { SHELF_AREAS, SHELF_DISCLAIMER, SHELF_PATH, scoreShelf, shelfQuestions } from "@/lib/scorecards/shelf-score";
import ShelfResultView from "./ShelfResultView";

/* The Smart Shelf Score. The questions are open to everyone; the score needs a sign-in (useScorecard). */

const count = (a: Record<string, string>) => shelfQuestions(a).length;
type Last = { overall: number; at: string; habit: string | null; answers: Record<string, string>; to: string };

export default function ShelfScorecard({ stats }: { stats: { products: number; brands: number } }) {
  const s = useScorecard<{ source: string }>({ audience: "shopper", path: SHELF_PATH, event: "shelf_score", count });
  const [last, setLast] = useState<Last | null>(null);
  const signedIn = !!s.user;

  useEffect(() => {
    if (!signedIn || s.step !== "start") return;
    let live = true;
    fetch("/api/scorecard/shopper/last").then((r) => r.json()).then((d) => { if (live) setLast(d.last ?? null); }).catch(() => undefined);
    return () => { live = false; };
  }, [signedIn, s.step]);

  if (s.step === "result" && s.done) return <ShelfResultView result={scoreShelf(s.done.answers)} done={s.done} email={s.email} headingRef={s.heading} onRetake={s.restart} />;
  if (s.step === "gate") return <GateStage areas={SHELF_AREAS} onSignIn={s.signIn} onRestart={s.restart} headingRef={s.heading} />;
  if (s.step === "working") return <WorkingStage />;

  if (s.step === "questions") {
    const questions = shelfQuestions(s.answers);
    const q = questions[s.index];
    const section = "area" in q ? SHELF_AREAS.find((a) => a.id === q.area)?.name ?? "" : "About you (not scored)";
    return (
      <QuestionScreen id={q.id} text={q.text} section={section} options={q.options} chosen={s.answers[q.id]} index={s.index} total={questions.length}
        headingRef={s.heading} onChoose={(v) => s.choose(q.id, v)} onBack={s.back} />
    );
  }

  return (
    <div className={`${css.page} overflow-x-clip bg-white`}>
      <div className="mx-auto flex max-w-[1200px] flex-col px-5 pb-10 pt-8 sm:px-8 md:min-h-[calc(100svh-130px)] md:justify-between md:pb-12 md:pt-14 lg:px-12">
        <div>
          <p className="mb-4 text-[15px] text-teal-700 md:mb-6">The Smart Shelf Score</p>
          <h1 className="-ml-[0.03em] font-display font-light text-[clamp(50px,14.6vw,96px)] leading-[0.92] tracking-[-0.05em] text-ink-950 md:text-[clamp(84px,11.4vw,164px)]">
            <span className={css.line}><span>Are you buying</span></span>{" "}
            <span className={css.line}><span>the proof, or</span></span>{" "}
            <span className={css.line}><span className="text-teal-600">the promise?</span></span>
          </h1>
        </div>

        <div className={`${css.after} mt-8 grid gap-8 md:mt-12 md:grid-cols-[1.1fr_1fr] md:items-end md:gap-16`}>
          <div>
            {s.error && <p role="alert" className="mb-4 max-w-[460px] text-[15px] text-[#B3261E]">{s.error}</p>}
            {last ? (
              <p className="max-w-[460px] text-[17px] leading-relaxed text-ink-800">
                You scored <strong className="font-bold text-ink-950">{last.overall}</strong> on {new Date(last.at).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}.
                {last.habit && <> Your habit to change was “{last.habit.replace(/\.$/, "")}”. Has it stuck?</>}
                <button type="button" onClick={() => s.reopen({ answers: last.answers, lead: {}, to: last.to, id: null, previous: null })} className="focus-ring mt-2 block min-h-[44px] text-teal-700 underline underline-offset-4">See that result</button>
              </p>
            ) : (
              <p className="max-w-[460px] text-[17px] leading-relaxed text-ink-800">12 quick questions on how you shop for skincare. You get a score out of 100 and the one habit to change first.</p>
            )}
          </div>
          <div className="md:justify-self-end">
            <button type="button" onClick={() => s.begin({ source: campaign() })}
              className="focus-ring group inline-flex min-h-[60px] w-full items-center justify-center gap-3 rounded-lg bg-teal-600 px-9 text-[17px] font-bold text-white transition-[background-color,transform] duration-200 hover:bg-teal-700 active:scale-[0.98] md:w-auto">
              {last ? "Take it again" : "Start the questions"} <ArrowRight size={19} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
            </button>
            <p className="mt-3 text-[14px] text-ink-700">Free, about 2 minutes.{!signedIn && " You’ll sign in at the end to see your score."}</p>
          </div>
        </div>

        <p className="mt-9 border-t border-ink-200 pt-4 text-[13px] leading-relaxed text-ink-700 md:mt-12">
          {stats.products > 0 && <>From the team that has analysed {stats.products.toLocaleString("en-IN")} products from {stats.brands.toLocaleString("en-IN")} brands. </>}{SHELF_DISCLAIMER}
        </p>
      </div>
    </div>
  );
}
