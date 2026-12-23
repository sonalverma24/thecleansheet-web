"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { T } from "@/components/site-copy/SiteCopy";
import { useInView, useMotionOK } from "./HomeMotion";

/* The interactive half of "How the analyser reads a claim".

   QuestionList ticks the four questions one by one when it scrolls into view.
   ClaimCard plays the sample analysis as steps: the label, then the evidence,
   then the verdict stamps in. "Run it again" replays it.

   Both render their finished state on the server and with reduced motion. */

export function QuestionList({ questions }: { questions: string[] }) {
  const { ref, seen } = useInView<HTMLUListElement>(0.4);
  const motionOK = useMotionOK();
  const [count, setCount] = useState(0);
  const ticked = motionOK ? count : questions.length;

  useEffect(() => {
    if (!seen || !motionOK) return;
    const timers = questions.map((_, i) => window.setTimeout(() => setCount(i + 1), 250 + i * 280));
    return () => timers.forEach(clearTimeout);
  }, [seen, motionOK, questions]);

  return (
    <ul ref={ref} className="flex flex-col max-w-[480px]">
      {questions.map((q, i) => {
        const on = i < ticked;
        return (
          <li key={q} className="flex gap-3.5 py-[13px] border-b border-[#e5dfd6] text-[14px] text-[#282828] transition-colors duration-300 hover:bg-[#e3f1ef]/60 -mx-2 px-2 rounded-md">
            <span
              aria-hidden
              className={`flex-none mt-[1px] w-[18px] h-[18px] rounded-full flex items-center justify-center text-[10px] font-bold transition-all duration-300 ${on ? "bg-[#248179] text-white scale-100" : "border border-[#b0a8a4] text-transparent scale-90"}`}
            >
              ✓
            </span>
            <span className={`transition-opacity duration-300 ${on ? "opacity-100" : "opacity-50"}`}>
              <T k={`home.claim.question.${i + 1}`}>{q}</T>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// 0 = nothing yet, 1 = label, 2 = evidence, 3 = verdict
const STEP_MS = [350, 900, 1000];

export function ClaimCard() {
  const { ref, seen } = useInView<HTMLDivElement>(0.45);
  const motionOK = useMotionOK();
  const [played, setPlayed] = useState(0);
  const [run, setRun] = useState(0);
  const step = motionOK ? played : 3;

  useEffect(() => {
    if (!seen || !motionOK) return;
    let t = 0;
    const timers = STEP_MS.map((ms, i) => window.setTimeout(() => setPlayed(i + 1), (t += ms)));
    return () => timers.forEach(clearTimeout);
  }, [seen, motionOK, run]);

  const scanning = step > 0 && step < 3;

  return (
    <div ref={ref} className="relative border border-[#e5dfd6] rounded-[22px] overflow-hidden bg-white shadow-[0_1px_2px_rgba(40,40,40,0.06),0_8px_24px_rgba(40,40,40,0.06)]">
      <div className="relative bg-[#248179] text-white px-4 sm:px-6 py-3.5 md:py-[18px] flex flex-wrap justify-between items-center gap-x-4 gap-y-1 overflow-hidden">
        <span className="text-[12px] font-bold tracking-[0.08em] flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full ${scanning ? "bg-[#d2ff34] animate-pulse" : "bg-white/70"}`} />
          {scanning ? "ANALYSING…" : "SAMPLE CLAIM ANALYSIS"}
        </span>
        <span className="hidden sm:inline font-display font-light text-[22px]">What the proof really says</span>
        {/* progress through the three steps */}
        <span aria-hidden className="absolute left-0 bottom-0 h-[3px] bg-[#d2ff34] transition-[width] duration-700 ease-out" style={{ width: `${(step / 3) * 100}%` }} />
      </div>

      <Row shown={step >= 1}>
        <div className="flex gap-3 md:gap-5 p-4 sm:p-6 border-b border-[#e5dfd6] items-center">
          <div className="relative w-[60px] h-[60px] md:w-[88px] md:h-[88px] flex-none overflow-hidden rounded-lg border border-[#e5dfd6] bg-white">
            <Image src="/images/home/sample-product-blurred.webp" alt="A sample product pack, blurred on purpose" fill sizes="88px" className="object-cover" />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold tracking-[0.06em] text-[#4a4a4a]">THE PRODUCT LABEL SAYS</span>
            <span className="font-bold text-[17px] text-[#282828]">
              “Makes the pores <mark className={`bg-transparent text-inherit transition-[background-size] duration-700 bg-no-repeat bg-left-bottom [background-image:linear-gradient(#ffe6e4,#ffe6e4)] ${step >= 2 ? "[background-size:100%_45%]" : "[background-size:0%_45%]"}`}>appear</mark> smaller.”
            </span>
            <span className="text-[15px] text-[#4a4a4a] leading-[1.5]">
              A visual promise that sounds measurable, but depends on how and when it was measured.
            </span>
          </div>
        </div>
      </Row>

      <Row shown={step >= 2}>
        <div className="p-4 sm:p-6 border-b border-[#e5dfd6] flex flex-col gap-1.5">
          <span className="text-[12px] font-bold tracking-[0.06em] text-[#4a4a4a]">THE EVIDENCE SUPPLIED IN THIS EXAMPLE</span>
          <span className="font-bold text-[17px] text-[#282828]">4 week self assessment, 30 adults</span>
          <span className="text-[15px] text-[#4a4a4a] leading-[1.5]">
            Shows people felt their pores looked smaller. It does not measure pore size, and no control group was used.
          </span>
        </div>
      </Row>

      <Row shown={step >= 3}>
        <div className="px-4 sm:px-6 py-3.5 md:py-5 bg-[#ffe6e4] flex gap-3.5 items-start">
          <span aria-hidden className={`text-[#fd6158] font-bold text-[18px] leading-none ${step >= 3 ? "animate-lens-pop" : ""}`}>✗</span>
          <div className="flex-1 flex flex-col gap-1">
            <span className="font-bold text-[16px] text-[#c23d35]">Perception only, not measured</span>
            <span className="text-[14px] leading-[1.45] text-[#4a4a4a]">
              Instrument measurement against a control is needed under the TCCS framework.
            </span>
          </div>
          {step >= 3 && (
            <span aria-hidden className="hidden sm:inline-block flex-none self-center border-2 border-[#c23d35] text-[#c23d35] rounded-md px-2 py-1 text-[10px] font-bold tracking-[0.16em] animate-stamp-in">
              VERDICT
            </span>
          )}
        </div>
      </Row>

      <div className="px-4 sm:px-6 py-1.5 bg-white border-t border-[#e5dfd6] flex items-center justify-between gap-3">
        <p className="text-[13px] leading-[1.4] text-[#4a4a4a]">
          <span className="font-bold tracking-[0.12em] text-[#282828]">SAMPLE</span> · An illustrative example, not an analysis of any real product.
        </p>
        <button
          type="button"
          onClick={() => { setPlayed(0); setRun((r) => r + 1); }}
          disabled={scanning}
          className="flex-none min-h-[44px] -mr-2 px-2 text-[14px] font-bold text-[#1d6a63] hover:underline underline-offset-[3px] disabled:opacity-40 disabled:no-underline"
        >
          ↻ Run it again
        </button>
      </div>
    </div>
  );
}

function Row({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <div
      className="transition-[opacity,transform,filter] duration-500 ease-out"
      style={{ opacity: shown ? 1 : 0.15, transform: shown ? "none" : "translateY(8px)", filter: shown ? "none" : "blur(2px)" }}
    >
      {children}
    </div>
  );
}
