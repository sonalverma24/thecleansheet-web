"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode, type Ref } from "react";
import type { EmailState } from "./client";
import css from "./scorecard.module.css";

/* The dark stage the score appears on. Before sign-in the same stage is shown empty, so signing in fills it.
   White and teal only: green, amber and red mean something else on this site (our own verdict on a product). */

const STAGE = `${css.page} overflow-x-clip bg-teal-900 text-white`;
const WRAP = "mx-auto grid max-w-[1200px] gap-9 px-5 py-9 sm:px-8 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-16 md:py-16 lg:px-12";
const LIGHT = { color: "#fff" } as const;

/* Counts up to the score once. The real number is always what a screen reader gets. */
function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - began) / 1000));
      setN(Math.round(to * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const settle = setTimeout(() => setN(to), 1200); // Frames stop in a background tab.
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); };
  }, [to]);
  return <><span aria-hidden>{n}</span><span className="sr-only">{to}</span></>;
}

function Areas({ areas }: { areas: { id: string; name: string; score?: number }[] }) {
  return (
    <dl className="space-y-5 md:pb-4">
      {areas.map((a, i) => (
        <div key={a.id}>
          <div className="mb-2 flex justify-between gap-4 text-[15px] text-white"><dt>{a.name}</dt><dd className="tabular-nums">{a.score ?? <span className="sr-only">Shown after you sign in</span>}</dd></div>
          <div aria-hidden className="h-[3px] overflow-hidden bg-white/20">
            {a.score !== undefined && <div className={css.bar} style={{ width: `${a.score}%`, height: "100%", background: "#A8E4DF", animationDelay: `${0.25 + i * 0.09}s` }} />}
          </div>
        </div>
      ))}
    </dl>
  );
}

export function ScoreStage({ title, overall, tier, opening, areas, email, to, note, headingRef }: {
  title: string; overall: number; tier: string; opening: string; areas: { id: string; name: string; score: number }[];
  email: EmailState; to: string; note?: ReactNode; headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className={STAGE}>
      <div className={WRAP}>
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="font-sans text-[16px] font-normal outline-none [overflow-wrap:anywhere]" style={LIGHT}>{title}</h1>
          <p className="-ml-[0.04em] mt-1 font-display font-light tabular-nums text-[clamp(168px,27vw,340px)] leading-[0.86] tracking-[-0.06em]"><CountUp to={overall} /><span className="sr-only"> out of 100</span></p>
          <div className={css.tier}>
            <h2 className="mt-5 font-display font-light text-[34px] leading-tight tracking-[-0.02em] md:text-[46px]" style={LIGHT}>{tier}</h2>
            <p className="mt-2 max-w-[460px] text-[17px] leading-relaxed text-white/85">{opening}</p>
            {note && <p className="mt-3 text-[15px] text-teal-200">{note}</p>}
          </div>
        </div>
        <div>
          <Areas areas={areas} />
          <p role="status" className="mt-6 text-[14px] leading-relaxed text-white/75 [overflow-wrap:anywhere]">
            {email === "earlier" && "Out of 100."}
            {email === "sent" && `Out of 100. We’ve emailed a copy to ${to}.`}
            {email === "failed" && "Out of 100. We couldn’t email you a copy, so save or print this page to keep it."}
          </p>
        </div>
      </div>
    </section>
  );
}

export function GateStage({ areas, onSignIn, onRestart, headingRef }: {
  areas: { id: string; name: string }[]; onSignIn: () => void; onRestart: () => void; headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className={`${STAGE} min-h-[78vh]`}>
      <div className={WRAP}>
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="font-display font-light text-[clamp(54px,8.6vw,124px)] leading-[0.94] tracking-[-0.045em] outline-none" style={LIGHT}>
            <span className={css.line}><span>Your score</span></span>{" "}
            <span className={css.line}><span>is ready.</span></span>
          </h1>
          <div className={css.after}>
            <p className="mt-6 max-w-[440px] text-[17px] leading-relaxed text-white/85">Sign in to see it. We’ll email you a copy and save it to your account.</p>
            <button type="button" onClick={onSignIn} className="focus-ring mt-7 min-h-[56px] w-full rounded-lg bg-yellow-500 px-8 text-[16px] font-bold text-ink-950 transition-[background-color,transform] duration-200 hover:bg-yellow-400 active:scale-[0.98] sm:w-auto">Sign in to see my score</button>
            <p className="mt-5 max-w-[440px] text-[13px] leading-relaxed text-white/75">
              By signing in, you confirm that you are 18 or over. If you don’t sign in, we delete these answers after 7 days. See our <Link href="/privacy-policy" className="underline underline-offset-2">privacy policy</Link>.
            </p>
            <button type="button" onClick={onRestart} className="focus-ring mt-3 min-h-[44px] text-[14px] text-white underline underline-offset-4">Start again</button>
          </div>
        </div>
        <Areas areas={areas} />
      </div>
    </section>
  );
}

export function WorkingStage() {
  return <section className={`${STAGE} grid min-h-[78vh] place-items-center px-5`}><p role="status" className="font-display font-light text-[32px] md:text-[44px]">Adding up your answers…</p></section>;
}
