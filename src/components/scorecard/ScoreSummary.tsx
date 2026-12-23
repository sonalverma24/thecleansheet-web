import type { Ref } from "react";
import type { EmailState } from "./client";

/* The score, its name and a bar per area. Teal only: green, amber and red mean something else on this
   site (our own verdict on a product). */

const DISPLAY = { fontFamily: "var(--font-display)", fontWeight: 300 } as const;

export default function ScoreSummary({ title, overall, tier, opening, areas, email, to, headingRef }: {
  title: string; overall: number; tier: string; opening: string; areas: { id: string; name: string; score: number }[];
  email: EmailState; to: string; headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-14">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="text-[18px] text-[#1D5550] outline-none [overflow-wrap:anywhere]" style={{ fontFamily: "var(--font-sans)" }}>{title}</h1>
        <p className="mt-2 text-[88px] leading-none text-[#262525] md:text-[120px]" style={DISPLAY}>{overall}<span className="text-[22px] text-[#5E5B5B]"> out of 100</span></p>
        <h2 className="mt-3 text-[28px] text-[#262525] md:text-[34px]" style={DISPLAY}>{tier}</h2>
        <p className="mt-2 text-[17px] leading-relaxed text-black/75">{opening}</p>
        <p role="status" className="mt-4 text-[14px] text-[#5E5B5B] [overflow-wrap:anywhere]">
          {email === "sending" && "Emailing you a copy…"}
          {email === "sent" && `We’ve emailed a copy to ${to}.`}
          {email === "failed" && "We couldn’t email you a copy, so save or print this page to keep it."}
          {email === "skipped" && "We haven’t saved your answers or your score. Save this page if you want to keep it."}
        </p>
      </div>

      <dl className="space-y-5 self-center">
        {areas.map((a) => (
          <div key={a.id}>
            <div className="mb-1.5 flex justify-between gap-4 text-[15px] text-[#262525]"><dt>{a.name}</dt><dd className="tabular-nums">{a.score}</dd></div>
            <div aria-hidden className="h-2 overflow-hidden rounded-full bg-[#DDEBE9]"><div className="h-full rounded-full bg-[#248179]" style={{ width: `${a.score}%` }} /></div>
          </div>
        ))}
      </dl>
    </div>
  );
}
