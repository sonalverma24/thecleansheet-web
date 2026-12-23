"use client";

/* What common pack phrases do and do not tell you. Each phrase is drawn over with a highlighter as
   it reaches the middle of the screen. The text is always visible; only the highlight moves. */

import { useEffect, useRef, useState } from "react";
import { useMotionOK } from "./HomeMotion";
import css from "./consumer.module.css";

const PHRASES = [
  { says: "Dermatologist tested", ask: "A dermatologist was involved in a test. The phrase doesn’t say what they found." },
  { says: "Clinically proven", ask: "On how many people, for how long, and compared with what?" },
  { says: "Hypoallergenic", ask: "Made to cause fewer reactions. It can’t promise you won’t have one." },
  { says: "Paraben free", ask: "You know what was left out. You don’t know if the rest suits you." },
  { says: "Visible results", ask: "Someone saw a change. Did anyone measure it?" },
];

export default function PackDecoder() {
  return (
    <ul className="border-t border-ink-300">
      {PHRASES.map((p) => <Phrase key={p.says} {...p} />)}
    </ul>
  );
}

function Phrase({ says, ask }: { says: string; ask: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const motionOK = useMotionOK();
  const [read, setRead] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting || e.boundingClientRect.top < 0)) { setRead(true); io.disconnect(); }
    }, { rootMargin: "0px 0px -38% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <li ref={ref} className="grid gap-x-12 gap-y-3 border-b border-ink-300 py-6 md:grid-cols-[2.05fr_1fr] md:items-center md:py-7">
      <p className="font-display text-[clamp(38px,10.4vw,56px)] font-light leading-[1.02] tracking-[-0.04em] text-ink-950 md:text-[clamp(44px,5.4vw,78px)]">
        <span className={`${css.mark} ${motionOK && !read ? css.unread : ""}`}>{says}</span>
      </p>
      <p className="max-w-[380px] text-[17px] leading-[1.5] text-ink-800 md:text-[18px]">{ask}</p>
    </li>
  );
}
