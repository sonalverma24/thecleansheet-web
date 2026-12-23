"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { T } from "@/components/site-copy/SiteCopy";

/* Hero photo with a magnifying glass that rests on the empty wall, then sweeps
   the shelf. At each stop the lens shows the product enlarged and a teal layer
   develops inside it, while a frosted checklist laid over the right of the
   photo ticks the matching check and shows its detail. After the pass the glass
   rests with every item ticked, then the checklist clears and it runs again.

   On a desktop the glass follows the pointer while it is over the photo (the
   sweep carries on underneath and takes over again when the pointer leaves).

   Server render and reduced motion show the finished state: lens at rest and
   every item ticked, so nothing depends on the animation running. */

const SRC = "/images/home/photos/hero-shelf.webp";
const RATIO = 1122 / 1402; // photo height / width
const LENS = 0.24; // lens diameter, as a share of the photo's width
const ZOOM = 1.8;

// Lens centres as shares of the photo (the photo is shown mirrored; these are
// on-screen positions).
const REST = { x: 0.14, y: 0.22 };
// All stops stay in the left half, clear of the checklist on the right.
const STOPS = [
  { x: 0.13, y: 0.66 }, // the cream jars
  { x: 0.25, y: 0.6 }, // the pink frosted bottle
  { x: 0.43, y: 0.64 }, // the teal bottle's label
];

// [label, status, detail]
const CHECKS: [string, string, string][] = [
  ["Ingredients evaluated", "Explained", "What each ingredient does, in plain words."],
  ["Claims mapped to tests", "Explained", "Each claim on the pack next to what was tested."],
  ["Who should use caution", "Visible", "Skin types and sensitivities flagged."],
];

const MOVE_MS = 1100;
const DWELL_MS = 1700;
const REST_MS = 2600;

export default function HeroMagnifier() {
  // step: -1 = resting on the wall, 0..2 = over a product
  const [step, setStep] = useState(-1);
  // true once the lens has arrived and settled at the current stop
  const [settled, setSettled] = useState(false);
  const [done, setDone] = useState<boolean[]>([true, true, true]);
  // where the pointer holds the glass, as shares of the photo; null when the sweep drives it
  const [hold, setHold] = useState<{ x: number; y: number } | null>(null);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    setHold({
      x: clamp((e.clientX - r.left) / r.width, LENS / 2, 1 - LENS / 2),
      y: clamp((e.clientY - r.top) / r.height, LENS / RATIO / 2, 1 - LENS / RATIO / 2),
    });
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));

    (async () => {
      await wait(900);
      while (!cancelled) {
        setDone([false, false, false]);
        for (let i = 0; i < STOPS.length && !cancelled; i++) {
          setSettled(false);
          setStep(i);
          await wait(MOVE_MS);
          if (cancelled) return;
          setSettled(true);
          await wait(450);
          if (cancelled) return;
          setDone((d) => d.map((v, j) => (j === i ? true : v)));
          await wait(DWELL_MS);
        }
        if (cancelled) return;
        setSettled(false);
        setStep(-1);
        await wait(REST_MS);
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  const at = hold ?? (step < 0 ? REST : STOPS[step]);
  const lensStyle = {
    width: `${LENS * 100}%`,
    left: `${(at.x - LENS / 2) * 100}%`,
    top: `${(at.y - LENS / RATIO / 2) * 100}%`,
  };
  // The enlarged photo inside the lens, in units of the lens's own size.
  const k = ZOOM / LENS;
  const innerStyle = {
    width: `${k * 100}%`,
    height: `${k * RATIO * 100}%`,
    left: `${(0.5 - at.x * k) * 100}%`,
    top: `${(0.5 - at.y * k * RATIO) * 100}%`,
  };
  const ease = `cubic-bezier(0.65, 0, 0.35, 1)`;
  const move = hold ? "left 90ms linear, top 90ms linear" : `left ${MOVE_MS}ms ${ease}, top ${MOVE_MS}ms ${ease}`;

  return (
    <>
      <div
        className="group/photo relative rounded-[22px] overflow-hidden aspect-[1402/1122] bg-[#f3dcc4] md:cursor-none"
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHold(null)}
      >
        <Image
          src={SRC}
          alt="Skincare bottles, tubes and jars on a sunlit shelf"
          fill
          priority
          sizes="(min-width: 1024px) 560px, 100vw"
          className="object-cover -scale-x-100"
        />

        {/* The magnifying glass */}
        <div aria-hidden className="absolute aspect-square pointer-events-none" style={{ ...lensStyle, transition: move }}>
          {/* handle */}
          <div className="absolute left-[86%] top-[86%] w-[16%] h-[54%] origin-top -rotate-45 rounded-full bg-gradient-to-b from-[#2f8f86] to-[#1d6a63] shadow-[0_6px_14px_rgba(0,0,0,0.25)]" />
          <div className="absolute left-[80%] top-[80%] w-[18%] h-[14%] origin-top -rotate-45 rounded-[4px] bg-[#d9d2c7]" />
          {/* glass */}
          <div className="absolute inset-0 rounded-full overflow-hidden bg-[#f3dcc4] ring-[3px] ring-white shadow-[0_0_0_5px_rgba(36,129,121,0.85),0_14px_30px_rgba(0,0,0,0.25)]">
            <div className="absolute -scale-x-100" style={{ ...innerStyle, transition: move }}>
              <Image src={SRC} alt="" fill sizes="(min-width: 1024px) 1200px, 100vw" className="object-cover" />
            </div>
            {/* the layer that develops at each stop */}
            {hold && (
              <div className="absolute inset-0 animate-lens-develop">
                <div className="absolute inset-0 bg-[#248179]/10" />
                <div className="absolute inset-[14%] rounded-full border border-dashed border-white/80" />
              </div>
            )}
            {!hold && settled && step >= 0 && (
              <div key={step} className="absolute inset-0 animate-lens-develop">
                <div className="absolute inset-0 bg-[#248179]/15" />
                <div className="absolute inset-x-0 h-[30%] bg-gradient-to-b from-transparent via-white/45 to-transparent animate-lens-scan" />
                <div className="absolute inset-[14%] rounded-full border border-dashed border-white/80" />
              </div>
            )}
            {/* glass sheen */}
            <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.45),transparent_45%)]" />
          </div>
        </div>

        {/* Desktop hint: the glass can be moved */}
        <span aria-hidden className="hidden md:inline-flex absolute bottom-[4%] right-[3%] items-center gap-1.5 rounded-full bg-white/85 backdrop-blur-sm px-3 py-1.5 text-[12px] font-bold text-[#1d6a63] shadow-sm transition-opacity duration-300 group-hover/photo:opacity-0">
          <span className="relative flex w-2 h-2"><span className="absolute inset-0 rounded-full bg-[#248179] animate-ping opacity-60" /><span className="relative w-2 h-2 rounded-full bg-[#248179]" /></span>
          Move the glass to inspect
        </span>

        {/* The checklist laid over the right of the photo */}
        <div className="absolute top-[4%] right-[3%] w-[54%] md:w-[44%] lg:w-[43%] overflow-hidden rounded-[10px] border border-white/70 bg-white/25 backdrop-blur-[2px] [text-shadow:0_0_6px_rgba(255,255,255,0.9)] px-2.5 py-2 lg:px-3.5 lg:py-3">
          {/* test-layer marks: faint grid, corner brackets, a slow scan line */}
          <div aria-hidden className="absolute inset-0 pointer-events-none opacity-40 bg-[linear-gradient(rgba(36,129,121,0.18)_1px,transparent_1px),linear-gradient(90deg,rgba(36,129,121,0.18)_1px,transparent_1px)] bg-[size:14px_14px]" />
          <span aria-hidden className="absolute top-1 left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-[#248179]" />
          <span aria-hidden className="absolute top-1 right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-[#248179]" />
          <span aria-hidden className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-[#248179]" />
          <span aria-hidden className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-[#248179]" />
          <div aria-hidden className="absolute inset-x-0 h-6 pointer-events-none bg-gradient-to-b from-transparent via-[#248179]/15 to-transparent animate-layer-scan" />
          <div className="relative text-[11px] font-bold tracking-[-0.02em] lg:tracking-[0.1em] text-[#1d6a63] pb-1.5 lg:pb-2 border-b border-dashed border-[#248179]/40">
            <T k="home.hero.shoppers.title">WHAT SHOPPERS CAN SEE</T>
          </div>
          <ul className="relative">
            {CHECKS.map(([label, value, detail], i) => {
              const active = step === i && !done[i];
              return (
                <li key={label} className={`flex gap-2 pt-1.5 lg:pt-2 ${i < CHECKS.length - 1 ? "pb-1.5 lg:pb-2 border-b border-dashed border-[#248179]/30" : ""}`}>
                  <span
                    aria-hidden
                    className={`flex-none mt-[1px] w-3.5 h-3.5 lg:w-4 lg:h-4 rounded-full flex items-center justify-center text-[8px] lg:text-[9px] font-bold text-white transition-colors duration-300 ${done[i] ? "bg-[#248179]" : active ? "border-2 border-[#248179] animate-pulse" : "border border-[#282828]/40 bg-white/40"}`}
                  >
                    {done[i] && <span key="tick" className="animate-lens-pop">✓</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-1.5">
                      <span className={`text-[12px] lg:text-[13px] font-semibold leading-tight transition-colors duration-300 ${done[i] || active ? "text-[#282828]" : "text-[#282828]/60"}`}>
                        <T k={`home.hero.shoppers.${i + 1}.label`}>{label}</T>
                      </span>
                      {done[i] && (
                        <span key="v" className="hidden sm:inline flex-none text-[11px] font-bold text-[#1d6a63] animate-lens-pop">
                          <T k={`home.hero.shoppers.${i + 1}.status`}>{value}</T>
                        </span>
                      )}
                    </span>
                    {done[i] ? (
                      <span key="d" className="hidden sm:block text-[11px] lg:text-[12px] leading-snug text-[#282828] mt-0.5 animate-lens-pop">
                        <T k={`home.hero.shoppers.${i + 1}.detail`}>{detail}</T>
                      </span>
                    ) : active ? (
                      <span key="c" className="hidden sm:block text-[11px] lg:text-[12px] leading-snug text-[#248179] mt-0.5">
                        <T k="home.hero.shoppers.checking">Checking…</T>
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </>
  );
}
