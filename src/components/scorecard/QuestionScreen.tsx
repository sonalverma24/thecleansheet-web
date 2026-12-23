import type { Ref } from "react";

/* One question per screen, with progress. Choosing an answer moves on; Back keeps every answer. */
export default function QuestionScreen({ id, text, section, options, chosen, index, total, headingRef, onChoose, onBack }: {
  id: string; text: string; section: string; options: { value: string; label: string }[]; chosen?: string;
  index: number; total: number; headingRef: Ref<HTMLHeadingElement>; onChoose: (value: string) => void; onBack: () => void;
}) {
  return (
    <div className="min-h-[70vh] bg-[#F9F8F7] px-5 py-8 md:py-16">
      <div className="mx-auto max-w-[680px]">
        <div className="mb-2 flex items-center justify-between gap-4 text-[14px] text-[#5E5B5B]">
          <span>{section}</span>
          <span className="shrink-0 tabular-nums">Question {index + 1} of {total}</span>
        </div>
        <div className="mb-8 h-1.5 overflow-hidden rounded-full bg-[#DDEBE9] md:mb-12" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <div className="h-full rounded-full bg-[#248179] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(index / total) * 100}%` }} />
        </div>

        <h1 ref={headingRef} tabIndex={-1} id="question" className="mb-6 text-[26px] leading-[1.2] text-[#262525] outline-none md:mb-8 md:text-[34px]" style={{ fontFamily: "var(--font-display)", fontWeight: 300 }}>{text}</h1>

        <div role="group" aria-labelledby="question" className="space-y-3">
          {options.map((o) => (
            <button key={`${id}-${o.value}`} type="button" aria-pressed={chosen === o.value} onClick={() => onChoose(o.value)}
              className={`focus-ring block min-h-[56px] w-full rounded-xl border px-5 py-4 text-left text-[16px] text-[#262525] transition-colors ${chosen === o.value ? "border-[#248179] bg-[#EDF8F7]" : "border-[#D9D3CA] bg-white hover:border-[#248179]"}`}>
              {o.label}
            </button>
          ))}
        </div>

        {index > 0 && (
          <button type="button" onClick={onBack} className="focus-ring mt-6 min-h-[44px] text-[15px] text-[#1D5550] underline underline-offset-4">Back</button>
        )}
      </div>
    </div>
  );
}
