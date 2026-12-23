import type { Ref } from "react";
import css from "./scorecard.module.css";

/* One question per screen, with progress. Choosing an answer moves on; Back keeps every answer. */
export default function QuestionScreen({ id, text, section, options, chosen, index, total, headingRef, onChoose, onBack }: {
  id: string; text: string; section: string; options: { value: string; label: string }[]; chosen?: string;
  index: number; total: number; headingRef: Ref<HTMLHeadingElement>; onChoose: (value: string) => void; onBack: () => void;
}) {
  return (
    <div className={`${css.page} min-h-[78vh] overflow-x-clip bg-cream-100`}>
      <div className="h-1.5 bg-teal-100" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
        <div className={`${css.progress} h-full bg-teal-600`} style={{ transform: `scaleX(${index / total})` }} />
      </div>
      <div className="mx-auto grid max-w-[1200px] gap-x-16 px-5 py-7 sm:px-8 md:grid-cols-[1fr_1.05fr] md:py-20 lg:px-12">
        <div className="md:sticky md:top-28 md:self-start">
          <p className="mb-5 flex justify-between gap-4 text-[14px] text-ink-700 md:mb-8 md:block">
            <span>{section}</span>
            <span className="tabular-nums md:mt-1 md:block">Question {index + 1} of {total}</span>
          </p>
          <h1 key={id} ref={headingRef} tabIndex={-1} id="question" className={`${css.question} mb-6 font-display font-light text-[30px] leading-[1.1] tracking-[-0.02em] text-ink-950 outline-none [text-wrap:balance] md:mb-0 md:text-[clamp(38px,4vw,54px)] md:leading-[1.05]`}>{text}</h1>
        </div>

        <div>
          <div role="group" aria-labelledby="question" key={id} className={`${css.question} border-t border-ink-300`}>
            {options.map((o) => (
              <button key={o.value} type="button" aria-pressed={chosen === o.value} onClick={() => onChoose(o.value)}
                className={`focus-ring group flex min-h-[64px] w-full items-center justify-between gap-5 border-b border-ink-300 py-4 text-left text-[17px] leading-snug transition-[padding,background-color,color] duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:bg-white hover:px-4 md:min-h-[84px] md:text-[20px] ${chosen === o.value ? "bg-white px-4 text-teal-700" : "text-ink-950"}`}>
                {o.label}
                <span aria-hidden className={`h-5 w-5 shrink-0 rounded-full border-2 transition-colors ${chosen === o.value ? "border-teal-600 bg-teal-600" : "border-ink-400 group-hover:border-teal-600"}`} />
              </button>
            ))}
          </div>
          {index > 0 && (
            <button type="button" onClick={onBack} className="focus-ring mt-5 min-h-[44px] text-[15px] text-teal-700 underline underline-offset-4">Back</button>
          )}
        </div>
      </div>
    </div>
  );
}
