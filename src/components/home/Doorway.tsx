"use client";

/* The opening screen: "What brings you here?" with two doors. A shopper's doors part to show the
   home page, which is already loaded underneath (so search engines and slow phones get the page
   either way). A brand goes to /for-brands. Escape and "Skip" mean "just show me the page". */

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ArrowRight } from "lucide-react";
import { DOORWAY_ID, DOORWAY_KEY, openDoorway } from "@/lib/doorway";
import css from "./doorway.module.css";

const PART_MS = 780;

const DOORS = [
  { audience: "consumer", label: "For consumers", title: "I buy skincare", note: "See what a product’s claims are really worth.", img: "/images/creatives/hero-hand.jpg", focus: "object-[50%_38%]", block: "bg-teal-600" },
  { audience: "brand", label: "For brands", title: "I make skincare", note: "Prove your claims with independent certification.", img: "/images/creatives/dropper-drop.jpg", focus: "object-[30%_60%]", block: "bg-ink-950" },
] as const;

export default function Doorway() {
  const ref = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    openDoorway(DOORWAY_ID, DOORWAY_KEY); // a client-side visit, where the inline script does not run
  }, []);

  const walkIn = (e: SyntheticEvent) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; // closes at once by itself
    e.preventDefault();
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => {
      ref.current?.close();
      setLeaving(false);
    }, PART_MS);
  };

  return (
    <dialog
      ref={ref}
      id={DOORWAY_ID}
      aria-labelledby="doorway-title"
      tabIndex={-1}
      autoFocus
      suppressHydrationWarning // the inline script may have opened it already
      onCancel={walkIn}
      className={`${css.dialog} ${leaving ? css.leaving : ""}`}
    >
      <form method="dialog" onSubmit={walkIn} className="relative flex min-h-full flex-col font-sans">
        <div className={`${css.question} ${css.safeTop} flex flex-none items-center justify-between gap-4 bg-white pb-4 text-ink-950`}>
          <h2 id="doorway-title" className="font-display text-[25px] font-light leading-none tracking-[-0.025em] md:text-[40px]">What brings you here?</h2>
          <button type="submit" className="-mr-2 min-h-[44px] flex-none px-2 text-[17px] font-bold underline underline-offset-4 hover:text-teal-600">
            Skip
          </button>
        </div>

        <div className="flex flex-1 flex-col md:flex-row">
          {DOORS.map((d) => {
            const className = `${css.door} group relative flex flex-1 flex-col text-left text-white focus-visible:outline-4 focus-visible:-outline-offset-8 focus-visible:outline-yellow-500`;
            const body = (
              <>
                <span className="relative block min-h-0 w-full flex-1 overflow-hidden bg-cream-200">
                  <Image src={d.img} alt="" fill sizes="(min-width: 768px) 60vw, 100vw" className={`${css.photo} object-cover ${d.focus}`} />
                </span>
                <span className={`${d.block} ${css.block} block w-full flex-none pb-6 pt-5`}>
                  <span className="block text-[16px]">{d.label}</span>
                  <span className={`${css.line} mt-1 whitespace-nowrap font-display text-[clamp(40px,11.5vw,56px)] font-light leading-[1.02] tracking-[-0.04em] md:text-[clamp(44px,5.6vw,92px)]`}>
                    <span>{d.title}</span>
                  </span>
                  <span className="mt-2 flex items-center justify-between gap-4 md:mt-4">
                    <span className="text-[17px] leading-[1.4] md:text-[18px]">{d.note}</span>
                    <span className="flex size-11 flex-none items-center justify-center rounded-full bg-yellow-500 text-ink-950 md:size-14">
                      <ArrowRight size={22} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </span>
                </span>
              </>
            );
            return d.audience === "brand"
              ? <Link key={d.audience} href="/for-brands" className={className}>{body}</Link>
              : <button key={d.audience} type="submit" className={className}>{body}</button>;
          })}
        </div>
      </form>
    </dialog>
  );
}
