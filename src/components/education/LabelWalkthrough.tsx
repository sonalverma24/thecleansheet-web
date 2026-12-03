"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cover } from "@/components/education/EduMotion";

/* ────────────────────────────────────────────────────────────────
   "How to read a label in a minute". A collage (a real back-of-pack
   photo, an example front label and an example ingredient list) beside
   four tips. The tips step through on their own while the block is on
   screen; clicking or hovering a tip takes over. The active tip lights
   up the words it is about on the example label.
──────────────────────────────────────────────────────────────── */

const TEAL = "#248179";
const INK = "#262525";
const MUTED = "#767373";
const SOFT = "#A7A5A5";

const NOTES = [
  { n: 1, title: "Read from the top", body: "Ingredients are listed from most to least. The first few make up most of what's in the bottle, which is usually water and a humectant like glycerin." },
  { n: 2, title: "Find the 1% line", body: "In the EU and many other markets, ingredients at 1% or less can be listed in any order. Phenoxyethanol is capped at 1% in the EU, so what comes after it is a rough guide to what's present in small amounts." },
  { n: 3, title: "Parfum is one word for many", body: "“Parfum” or “Fragrance” can stand for dozens of materials that aren't named. If scent bothers your skin, this is the word to look for." },
  { n: 4, title: "Hold the front to the back", body: "The star of the front label can sit below the 1% line on the back. And every claim on the front needs evidence behind it." },
] as const;

const TINT: Record<number, string> = { 1: "#D4F2EF", 2: "#D4F2EF", 3: "#FEE3E1", 4: "#F4FFCC" };

function Term({ step, active, children }: { step: number; active: number; children: ReactNode }) {
  const on = step === active;
  return (
    <span className="whitespace-nowrap">
      <span
        className="rounded px-1 transition-all duration-500"
        style={{
          background: on ? TINT[step] : "transparent",
          boxShadow: on ? `0 0 0 1.5px ${step === 3 ? "#FEA09A" : step === 4 ? "#AACC18" : "#72CEC8"}` : "none",
        }}
      >
        {children}
      </span>
      <Marker n={step} on={on} />
    </span>
  );
}

function Marker({ n, on }: { n: number; on: boolean }) {
  return (
    <sup
      aria-hidden
      className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-[10px] font-medium ml-0.5 -translate-y-1 transition-all duration-500"
      style={{ background: on ? TEAL : "#DDDCDC", color: on ? "#fff" : "#767373", transform: `translateY(-4px) scale(${on ? 1.15 : 1})` }}
    >
      {n}
    </sup>
  );
}

export default function LabelWalkthrough() {
  const [active, setActive] = useState(1);
  const [held, setHeld] = useState(false);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (held || !visible) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setActive((a) => (a % NOTES.length) + 1), 4200);
    return () => clearInterval(id);
  }, [held, visible]);

  const choose = (n: number) => { setActive(n); setHeld(true); };

  return (
    <div ref={box} className="mt-12 grid lg:grid-cols-[1.1fr_1fr] gap-10 lg:gap-16 items-center">
      {/* Collage */}
      <div className="relative">
        <div className="relative lg:h-[540px]">
          <Cover
            src="/images/ingredient-transparency.jpg"
            alt="The back of a skincare tube with its ingredient list printed as a table"
            sizes="(max-width: 1024px) 100vw, 460px"
            className="aspect-[4/3] lg:aspect-auto lg:absolute lg:left-0 lg:top-0 lg:w-[74%] lg:h-[360px] shadow-[0_30px_60px_-30px_rgba(15,44,42,0.45)]"
          />

          {/* Front of pack */}
          <div
            className="hidden sm:flex lg:absolute lg:right-0 lg:top-10 sm:absolute sm:right-4 sm:top-4 w-[180px] h-[230px] rounded-2xl p-5 flex-col justify-between text-white shadow-2xl rotate-[3deg] transition-transform duration-500 hover:rotate-0"
            style={{ background: "linear-gradient(160deg, #1D5550 0%, #0F2C2A 100%)", boxShadow: active === 4 ? "0 0 0 3px #D6FF3E, 0 30px 60px -20px rgba(0,0,0,.5)" : undefined }}
          >
            <p className="text-[9.5px] uppercase" style={{ letterSpacing: "0.2em", color: "#A8E4DF" }}>Front</p>
            <div>
              <p className="font-display text-[22px] leading-tight" style={{ fontWeight: 300, color: "#fff" }}>Centella<br />Calming Serum</p>
              <p className="mt-2 text-[12px] text-white/80 whitespace-nowrap">Soothes in 7 days<Marker n={4} on={active === 4} /></p>
            </div>
            <p className="text-[10px] text-white/45">Example product</p>
          </div>

          {/* Back of pack */}
          <div className="relative mt-4 lg:mt-0 lg:absolute lg:right-0 lg:bottom-0 lg:w-[72%] rounded-2xl p-6 bg-white shadow-[0_30px_70px_-30px_rgba(15,44,42,0.45)] ring-1 ring-black/5">
            <p className="text-[10px] uppercase" style={{ letterSpacing: "0.2em", color: SOFT }}>Back · Ingredients</p>
            <p className="mt-3 text-[14px] leading-[2]" style={{ color: INK }}>
              <Term step={1} active={active}>Aqua, Glycerin</Term>, Niacinamide, Butylene Glycol, Sodium Hyaluronate, Panthenol,{" "}
              <Term step={2} active={active}>Phenoxyethanol</Term>,{" "}
              <Term step={3} active={active}>Parfum</Term>,{" "}
              <Term step={4} active={active}>Centella Asiatica Extract</Term>, Ethylhexylglycerin.
            </p>
            <p className="mt-4 pt-3 border-t border-dashed text-[11px]" style={{ borderColor: "#C2C0C0", color: SOFT }}>
              Illustrative list, not a real product.
            </p>
          </div>

          {/* Phones and tablets: the tip sits right under the label it lights up */}
          <div className="lg:hidden mt-4 rounded-2xl bg-white p-5 ring-1 ring-black/5">
            <div className="flex items-center gap-2" role="group" aria-label="Label tips">
              {NOTES.map((note) => {
                const on = note.n === active;
                return (
                  <button
                    key={note.n}
                    type="button"
                    onClick={() => choose(note.n)}
                    aria-pressed={on}
                    aria-label={`Tip ${note.n}: ${note.title}`}
                    className="w-11 h-11 rounded-full flex items-center justify-center text-[14px] transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-[#248179] focus-visible:ring-offset-2"
                    style={{ background: on ? TEAL : "transparent", color: on ? "#fff" : TEAL, boxShadow: on ? "none" : `inset 0 0 0 1.5px ${TEAL}` }}
                  >
                    {note.n}
                  </button>
                );
              })}
            </div>
            <div key={active} className="mt-4 edu-tip" aria-live="polite">
              <p className="text-[17px]" style={{ color: INK }}>{NOTES[active - 1].title}</p>
              <p className="mt-1.5 text-[14.5px] leading-[1.65]" style={{ color: MUTED }}>{NOTES[active - 1].body}</p>
            </div>
            {!held && (
              <span aria-hidden className="block mt-4 h-[2px] w-full rounded-full overflow-hidden bg-black/[0.06]">
                <span key={active} className="block h-full edu-progress" style={{ background: TEAL }} />
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tips */}
      <ol className="hidden lg:flex flex-col">
        {NOTES.map((note) => {
          const on = note.n === active;
          return (
            <li key={note.n}>
              <button
                type="button"
                onClick={() => choose(note.n)}
                onMouseEnter={() => choose(note.n)}
                aria-pressed={on}
                className="w-full text-left grid grid-cols-[36px_1fr] gap-4 py-5 border-b last:border-b-0 outline-none focus-visible:ring-2 focus-visible:ring-[#248179] rounded-lg transition-opacity duration-500"
                style={{ borderColor: "rgba(40,40,40,0.12)", opacity: on ? 1 : 0.55 }}
              >
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] transition-colors duration-500"
                  style={{ background: on ? TEAL : "transparent", color: on ? "#fff" : TEAL, boxShadow: on ? "none" : `inset 0 0 0 1.5px ${TEAL}` }}
                >
                  {note.n}
                </span>
                <span>
                  <span className="block text-[17px]" style={{ color: INK }}>{note.title}</span>
                  <span className="block mt-1.5 text-[14.5px] leading-[1.65]" style={{ color: MUTED }}>{note.body}</span>
                  {on && !held && (
                    <span aria-hidden className="block mt-3 h-[2px] w-full rounded-full overflow-hidden bg-black/[0.06]">
                      <span key={active} className="block h-full edu-progress" style={{ background: TEAL }} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <style>{`@keyframes edu-progress{from{width:0}to{width:100%}}.edu-progress{animation:edu-progress 4.2s linear forwards}@keyframes edu-tip{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}.edu-tip{animation:edu-tip .35s ease-out}@media (prefers-reduced-motion:reduce){.edu-progress{display:none}.edu-tip{animation:none}}`}</style>
    </div>
  );
}
