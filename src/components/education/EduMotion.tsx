"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";

/* ────────────────────────────────────────────────────────────────
   Small motion pieces for /education. Same rule as the site's
   Motion primitives: everything is VISIBLE by default (server render,
   no JS, reduced motion). Only after mount, and only for elements still
   below the fold (or when `onLoad` asks for it), do we reset them and
   play the animation, so the failure mode is "shown", never "blank".
──────────────────────────────────────────────────────────────── */

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** `played` starts true. If the element is below the fold after mount it flips
    to false, then back to true once it scrolls into view. With `onLoad`, an
    element already on screen also replays once, just after mount. */
function usePlay<T extends HTMLElement>(onLoad = false) {
  const ref = useRef<T>(null);
  const [played, setPlayed] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || typeof IntersectionObserver === "undefined") return;
    const r = el.getBoundingClientRect();
    const inView = r.top < window.innerHeight * 0.92 && r.bottom > 0;
    let raf = 0;
    if (inView) {
      if (!onLoad) return;
      raf = requestAnimationFrame(() => {
        setPlayed(false);
        raf = requestAnimationFrame(() => setPlayed(true));
      });
      return () => cancelAnimationFrame(raf);
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { setPlayed(true); io.disconnect(); }
    }, { rootMargin: "0px 0px -80px 0px" });
    raf = requestAnimationFrame(() => { setPlayed(false); io.observe(el); });
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [onLoad]);
  return { ref, played };
}

/* ═══ A number that counts up when it comes into view ═══ */

export function CountUp({ value, onLoad = false, duration = 1100, className, style }: {
  value: number; onLoad?: boolean; duration?: number; className?: string; style?: CSSProperties;
}) {
  const { ref, played } = usePlay<HTMLSpanElement>(onLoad);
  const armed = useRef(false);
  const fmt = (n: number) => n.toLocaleString("en-IN");

  /* Writes the number straight into the span (no state), so the server and
     no-JS render always show the real value. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!played) { armed.current = true; el.textContent = fmt(0); return; }
    if (!armed.current) { el.textContent = fmt(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      el.textContent = fmt(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [played, value, duration, ref]);

  return <span ref={ref} className={className} style={style}>{value.toLocaleString("en-IN")}</span>;
}

/* ═══ Image or looping video that wipes in and settles from a slight zoom ═══ */

export function Cover({ src, video, alt = "", sizes, className, rounded = "1.5rem", priority = false }: {
  src: string; video?: string; alt?: string; sizes: string; className?: string; rounded?: string; priority?: boolean;
}) {
  const { ref, played } = usePlay<HTMLDivElement>();
  const vid = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (video && reduced()) vid.current?.pause();
  }, [video]);

  return (
    <div
      ref={ref}
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{
        borderRadius: rounded,
        clipPath: played ? "inset(0% 0% 0% 0% round " + rounded + ")" : "inset(0% 0% 100% 0% round " + rounded + ")",
        transition: "clip-path 1s cubic-bezier(.22,1,.36,1)",
      }}
    >
      <div className="absolute inset-0" style={{ transform: played ? "scale(1)" : "scale(1.12)", transition: "transform 1.6s cubic-bezier(.22,1,.36,1)" }}>
        {video ? (
          <video ref={vid} className="absolute inset-0 w-full h-full object-cover" src={video} poster={src} autoPlay muted loop playsInline preload="metadata" aria-hidden />
        ) : (
          <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
        )}
      </div>
    </div>
  );
}

/* ═══ Stacked bar whose segments grow in when seen ═══ */

export function GrowBar({ parts, label }: { parts: { pct: number; colour: string }[]; label: string }) {
  const { ref, played } = usePlay<HTMLDivElement>();
  return (
    <div ref={ref} className="mt-3 flex h-2.5 rounded-full overflow-hidden bg-[#EEEDED]" role="img" aria-label={label}>
      {parts.map((p, i) => (
        <span
          key={i}
          style={{
            width: played ? `${p.pct}%` : "0%",
            background: p.colour,
            transition: `width 1.1s cubic-bezier(.22,1,.36,1) ${i * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}
