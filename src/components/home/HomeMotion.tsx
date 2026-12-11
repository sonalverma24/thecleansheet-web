"use client";

/* Small interactive pieces for the home page. Each one renders its finished
   state on the server and with reduced motion, so nothing depends on it running. */

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
/** True on the client when motion is allowed; false on the server and with reduced motion,
    so the server render and the first client render both show the finished state. */
export function useMotionOK() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia?.(REDUCE_QUERY);
      mq?.addEventListener("change", cb);
      return () => mq?.removeEventListener("change", cb);
    },
    () => !window.matchMedia?.(REDUCE_QUERY).matches,
    () => false,
  );
}

/** True from the first time the element scrolls into view. */
export function useInView<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      const t = window.setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, seen };
}

/** A number that counts up from zero when it scrolls into view. It shows the real number
    until then (server render, no JS, reduced motion), and a timer guarantees it ends on the
    real number even where animation frames do not run. */
export function CountUp({ value, duration = 1400 }: { value: number; duration?: number }) {
  const { ref, seen } = useInView<HTMLSpanElement>(0.6);
  const motionOK = useMotionOK();
  // null until the count starts, so the real number shows until then
  const [n, setN] = useState<number | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!seen || !motionOK || started.current) return;
    started.current = true;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const done = window.setTimeout(() => { cancelAnimationFrame(raf); setN(null); }, duration + 300);
    return () => { cancelAnimationFrame(raf); clearTimeout(done); setN(null); started.current = false; };
  }, [seen, motionOK, value, duration]);

  return <span ref={ref} className="tabular-nums">{(n ?? value).toLocaleString("en-IN")}</span>;
}

/** A card that tilts a little towards the pointer and carries a soft spotlight.
    Pointer devices only; on touch and with reduced motion it is a plain wrapper. */
export function TiltCard({
  children, className = "", max = 5, glow = "rgba(36,129,121,0.14)",
}: { children: ReactNode; className?: string; max?: number; glow?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || reducedMotion()) return;
    const r = ref.current!.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setStyle({
      transform: `perspective(900px) rotateX(${(0.5 - py) * max}deg) rotateY(${(px - 0.5) * max}deg) translateY(-3px)`,
      transition: "transform 120ms ease-out",
    });
    setSpot({ x: px * 100, y: py * 100 });
  };
  const onLeave = () => {
    setStyle({ transform: "", transition: "transform 500ms var(--ease-smooth)" });
    setSpot(null);
  };

  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={`relative h-full [transform-style:preserve-3d] ${className}`} style={style}>
      {children}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spot ? 1 : 0,
          background: spot ? `radial-gradient(420px circle at ${spot.x}% ${spot.y}%, ${glow}, transparent 45%)` : undefined,
        }}
      />
    </div>
  );
}

/** Cycles through example phrases, typing and erasing them, for a search placeholder. */
export function useTypingPlaceholder(phrases: string[], fallback: string, active: boolean) {
  const motionOK = useMotionOK();
  const [text, setText] = useState("");
  const on = active && motionOK;
  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(window.setTimeout(r, ms)));
    (async () => {
      await wait(1600);
      for (let i = 0; !cancelled; i = (i + 1) % phrases.length) {
        const p = phrases[i];
        for (let k = 1; k <= p.length && !cancelled; k++) { setText(p.slice(0, k)); await wait(55); }
        await wait(1500);
        for (let k = p.length; k >= 0 && !cancelled; k--) { setText(p.slice(0, k)); await wait(22); }
        await wait(300);
      }
    })();
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [on, phrases]);
  // Before the first phrase starts typing (and whenever it is off) show the plain placeholder.
  return on && text ? text : fallback;
}
