"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CountUp } from "@/components/education/EduMotion";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/* ────────────────────────────────────────────────────────────────
   The /education hero.
   Left: the promise and a live ingredient look-up.
   Right: the five library sections as a swiping carousel (most content
   first), each slide a small live preview of what's inside.
   All data arrives as props from the server page.
──────────────────────────────────────────────────────────────── */

export type Band = "low" | "medium" | "high" | "unrated";

export type HeroIngredient = { name: string; slug: string; band: Band };

/** Compact search index sent to the browser: [INCI name, band index]. The full
    directory runs to thousands of names, so slugs are rebuilt here instead of sent. */
export type HeroIndexEntry = [string, 0 | 1 | 2 | 3];
export const BAND_ORDER: Band[] = ["low", "medium", "high", "unrated"];

/** Same rule as toSlug in ingredient-utils (kept local so the 839-row data file
    is not pulled into the browser bundle). */
function slugOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

export type HeroSpotlight = { name: string; slug: string; band: Band; fn: string; eu: string; india: string };

export type HeroTab =
  | { id: "ingredients"; label: string; count: number; unit: string; href: string; spotlight: HeroSpotlight[] }
  | { id: "register"; label: string; count: number; unit: string; href: string; rows: { topic: string; standard: string }[] }
  | { id: "claims"; label: string; count: number; unit: string; href: string; claim: { name: string; group: string; need: string; notEnough: string } }
  | { id: "reads"; label: string; count: number; unit: string; href: string; post: { slug: string; title: string; category: string; readTime: string; image: string } }
  | { id: "guides"; label: string; count: number; unit: string; href: string; guides: { slug: string; label: string; desc: string; accent: string }[] };

const BAND: Record<Band, { label: string; dot: string; bg: string; fg: string }> = {
  low: { label: "Low concern", dot: "#2E9E96", bg: "#EDF8F7", fg: "#1D5550" },
  medium: { label: "Medium concern", dot: "#d39a2c", bg: "#FDF4E3", fg: "#8a5f12" },
  high: { label: "High concern", dot: "#E84940", bg: "#FFF2F1", fg: "#B83028" },
  unrated: { label: "Not rated yet", dot: "#A7A5A5", bg: "#F7F6F6", fg: "#5F5D5D" },
};

const TRY = ["Niacinamide", "Phenoxyethanol", "Retinol", "Salicylic Acid"];

const INCI_TEXTURE =
  "AQUA · GLYCERIN · NIACINAMIDE · BUTYLENE GLYCOL · SODIUM HYALURONATE · PANTHENOL · CETEARYL ALCOHOL · SQUALANE · CERAMIDE NP · TOCOPHEROL · ALLANTOIN · XANTHAN GUM · PHENOXYETHANOL · ETHYLHEXYLGLYCERIN · PARFUM · CENTELLA ASIATICA EXTRACT · ZINC OXIDE · CITRIC ACID · ";

/* ═══ Ingredient look-up ═══ */

function IngredientSearch({ entries }: { entries: HeroIndexEntry[] }) {
  const index = useMemo<HeroIngredient[]>(() => entries.map(([name, b]) => ({ name, slug: slugOf(name), band: BAND_ORDER[b] })), [entries]);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    const starts: HeroIngredient[] = [];
    const has: HeroIngredient[] = [];
    for (const i of index) {
      const n = i.name.toLowerCase();
      if (n.startsWith(term)) starts.push(i);
      else if (n.includes(term)) has.push(i);
      if (starts.length >= 6) break;
    }
    return [...starts, ...has].slice(0, 6);
  }, [q, index]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function go(i?: HeroIngredient) {
    if (i) router.push(`/ingredients/${i.slug}`);
    else router.push("/ingredients");
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi((h) => Math.min(h + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(results[hi]); }
    else if (e.key === "Escape") setOpen(false);
  }

  const showList = open && q.trim().length >= 2;

  return (
    <div ref={wrap} className="relative w-full max-w-[480px]">
      <label htmlFor={`${listId}-input`} className="sr-only">Look up an ingredient</label>
      <div className="flex items-center gap-3 rounded-2xl bg-white pl-5 pr-2 py-2 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)] focus-within:ring-4 focus-within:ring-[#72CEC8]/40 transition-shadow">
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#767373" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[hi] ? `${listId}-${hi}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={`Search ${index.length.toLocaleString("en-IN")} ingredients`}
          className="flex-1 min-w-0 bg-transparent py-2.5 text-[16px] text-[#262525] placeholder:text-[#8E8B8B] outline-none"
        />
        <button
          type="button"
          onClick={() => go(results[hi])}
          aria-label="Look up"
          className="rounded-xl px-3.5 min-[360px]:px-4 py-2.5 text-[14px] text-white bg-[#248179] hover:bg-[#1D5550] transition-colors flex-shrink-0"
        >
          <span aria-hidden className="hidden min-[360px]:inline">Look up</span>
          <span aria-hidden className="min-[360px]:hidden">→</span>
        </button>
      </div>

      {showList && (
        <ul id={listId} role="listbox" className="absolute z-20 left-0 right-0 mt-2 rounded-2xl bg-white p-1.5 shadow-2xl ring-1 ring-black/5">
          {results.length === 0 ? (
            <li className="px-4 py-3 text-[14px] text-[#767373]">
              No match yet. <Link href="/ingredients" className="text-[#248179] underline underline-offset-2">Browse the directory</Link>
            </li>
          ) : (
            results.map((r, i) => (
              <li
                key={r.slug}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === hi}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => { e.preventDefault(); go(r); }}
                className="flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 cursor-pointer text-[14.5px] text-[#262525]"
                style={{ background: i === hi ? "#EDF8F7" : undefined }}
              >
                <span className="truncate">{r.name}</span>
                <span className="inline-flex items-center gap-1.5 text-[12px] text-[#767373] flex-shrink-0">
                  <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: BAND[r.band].dot }} />
                  {BAND[r.band].label}
                </span>
              </li>
            ))
          )}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
        <span className="text-white/55">Try</span>
        {TRY.map((name) => {
          const hit = index.find((i) => i.name === name);
          return hit ? (
            <Link key={name} href={`/ingredients/${hit.slug}`} className="rounded-full px-3 py-1.5 text-white/85 border border-white/15 hover:border-white/40 hover:text-white transition-colors">
              {name}
            </Link>
          ) : null;
        })}
      </div>
    </div>
  );
}

/* ═══ Tab panels ═══ */

function OpenLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13.5px] text-white bg-[#248179] hover:bg-[#1D5550] transition-colors">
      {children} <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
    </Link>
  );
}

function IngredientsPanel({ tab }: { tab: Extract<HeroTab, { id: "ingredients" }> }) {
  const [i, setI] = useState(0);
  const s = tab.spotlight[i];
  if (!s) return null;
  const b = BAND[s.band];
  return (
    <div className="flex flex-col h-full min-w-0">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8B8B]">On the label</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {tab.spotlight.map((x, k) => (
          <button
            key={x.slug}
            type="button"
            onClick={() => setI(k)}
            aria-pressed={k === i}
            className="rounded-md px-2 py-1 text-[12.5px] transition-colors"
            style={k === i ? { background: "#262525", color: "#fff" } : { background: "#F7F6F6", color: "#5F5D5D" }}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div className="mt-5 rounded-2xl p-5 flex-1" style={{ background: "#F7F7F5" }}>
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-[24px] leading-tight text-[#262525]" style={{ fontWeight: 300 }}>{s.name}</h3>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] flex-shrink-0" style={{ background: b.bg, color: b.fg }}>
            <span aria-hidden className="w-1.5 h-1.5 rounded-full" style={{ background: b.dot }} />{b.label}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-[72px_1fr] gap-x-3 gap-y-2 text-[13px]">
          <dt className="text-[#8E8B8B]">Does</dt><dd className="text-[#343232]">{s.fn}</dd>
          <dt className="text-[#8E8B8B]">EU</dt><dd className="text-[#343232]">{s.eu}</dd>
          <dt className="text-[#8E8B8B]">India</dt><dd className="text-[#343232]">{s.india}</dd>
        </dl>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Link href={`/ingredients/${s.slug}`} className="text-[13.5px] text-[#248179] hover:underline underline-offset-4">Full profile</Link>
        <OpenLink href={tab.href}>All {tab.count.toLocaleString("en-IN")} ingredients</OpenLink>
      </div>
    </div>
  );
}

function RegisterPanel({ tab }: { tab: Extract<HeroTab, { id: "register" }> }) {
  return (
    <div className="flex flex-col h-full min-w-0">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8B8B]">The rules we test against</p>
      <ul className="mt-3 flex-1">
        {tab.rows.map((r) => (
          <li key={r.standard} className="flex items-baseline justify-between gap-4 py-3 border-b border-black/[0.07] last:border-b-0">
            <span className="text-[14.5px] text-[#262525]">{r.topic}</span>
            <span className="text-[12.5px] text-[#767373] tabular-nums text-right">{r.standard}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end"><OpenLink href={tab.href}>See all {tab.count} standards</OpenLink></div>
    </div>
  );
}

function ClaimsPanel({ tab }: { tab: Extract<HeroTab, { id: "claims" }> }) {
  const c = tab.claim;
  return (
    <div className="flex flex-col h-full min-w-0">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8B8B]">On the front of the pack</p>
      <h3 className="font-display text-[30px] leading-[1.1] text-[#262525] mt-3" style={{ fontWeight: 300 }}>&ldquo;{c.name}&rdquo;</h3>
      <div className="mt-5 grid gap-3 flex-1">
        <div className="rounded-2xl p-4" style={{ background: "#EDF8F7" }}>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#1D5550]">What we need to see</p>
          <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#262525]">{c.need}</p>
        </div>
        <div className="rounded-2xl p-4" style={{ background: "#FFF2F1" }}>
          <p className="text-[11px] uppercase tracking-[0.1em] text-[#B83028]">Doesn&apos;t count</p>
          <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[#262525]">{c.notEnough}</p>
        </div>
      </div>
      <div className="mt-5 flex justify-end"><OpenLink href={tab.href}>All {tab.count} claims</OpenLink></div>
    </div>
  );
}

function ReadsPanel({ tab }: { tab: Extract<HeroTab, { id: "reads" }> }) {
  const p = tab.post;
  return (
    <div className="flex flex-col h-full min-w-0">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8B8B]">Latest</p>
      <Link href={`/blog/${p.slug}`} className="group mt-3 block rounded-2xl overflow-hidden flex-1" style={{ background: "#F7F7F5" }}>
        <div className="relative aspect-[16/8] overflow-hidden">
          <Image src={p.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" sizes="380px" />
        </div>
        <div className="p-4">
          <p className="text-[10.5px] uppercase tracking-[0.08em] text-[#248179]">{p.category} <span className="text-[#A7A5A5]">· {p.readTime}</span></p>
          <h3 className="mt-1.5 text-[15.5px] leading-snug text-[#262525] group-hover:underline underline-offset-4 decoration-1 line-clamp-2">{p.title}</h3>
        </div>
      </Link>
      <div className="mt-5 flex justify-end"><OpenLink href={tab.href}>All {tab.count} articles</OpenLink></div>
    </div>
  );
}

function GuidesPanel({ tab }: { tab: Extract<HeroTab, { id: "guides" }> }) {
  return (
    <div className="flex flex-col h-full min-w-0">
      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8E8B8B]">Free skin-type guides</p>
      <ul className="mt-3 flex-1 grid grid-cols-[minmax(0,1fr)] gap-2">
        {tab.guides.map((g) => (
          <li key={g.slug}>
            <Link href={`/learn/guides/${g.slug}`} className="group flex items-center gap-3 rounded-xl px-3.5 py-3 hover:bg-[#F7F7F5] transition-colors">
              <span aria-hidden className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: g.accent }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] text-[#262525]">{g.label}</span>
                <span className="block text-[12.5px] text-[#767373] truncate">{g.desc}</span>
              </span>
              <span aria-hidden className="text-[#A7A5A5] group-hover:text-[#248179] transition-colors">↓</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex justify-end"><OpenLink href={tab.href}>Get the guides</OpenLink></div>
    </div>
  );
}

function Panel({ tab }: { tab: HeroTab }) {
  switch (tab.id) {
    case "ingredients": return <IngredientsPanel tab={tab} />;
    case "register": return <RegisterPanel tab={tab} />;
    case "claims": return <ClaimsPanel tab={tab} />;
    case "reads": return <ReadsPanel tab={tab} />;
    case "guides": return <GuidesPanel tab={tab} />;
  }
}

/* ═══ Swiping section carousel ═══
   One slide per library section. It turns by itself every ROTATE_MS until the
   visitor touches, clicks or types anywhere in the hero (or presses a key on the
   tabs); after that it only moves when they move it. Swipe on touch screens,
   arrows or the section names everywhere. No auto-turn with reduced motion. */

const ROTATE_MS = 6000;

function Arrow({ dir, onClick }: { dir: -1 | 1; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir < 0 ? "Previous section" : "Next section"}
      className="w-8 h-8 rounded-full border border-white/20 text-white/80 hover:text-white hover:border-white/50 transition-colors flex items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-[#72CEC8]"
    >
      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {dir < 0 ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}
      </svg>
    </button>
  );
}

function LibraryCarousel({ tabs, stopped, onStop }: { tabs: HeroTab[]; stopped: boolean; onStop: () => void }) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const n = tabs.length;
  const go = (i: number) => setActive(((i % n) + n) % n);
  const pick = (i: number) => { go(i); onStop(); };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduced(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  /* Only turn while the card is on screen and the browser tab is in front. */
  useEffect(() => {
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const rotating = !stopped && !reduced && !hover && visible;

  useEffect(() => {
    if (!rotating) return;
    /* An interval, not a one-shot timer: a tick that lands while the browser tab is
       in the background is skipped, and the next one still comes. */
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setActive((a) => (a + 1) % n);
    }, ROTATE_MS);
    return () => window.clearInterval(t);
  }, [rotating, active, n]);

  /* On phones the names are a sideways-scrolling row: keep the current one in view. */
  useEffect(() => {
    const el = refs.current[active];
    const row = el?.parentElement;
    if (!el || !row || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: Math.max(0, el.offsetLeft - 8), behavior: "smooth" });
  }, [active]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    let next = active;
    if (e.key in keys) next = (active + keys[e.key] + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else return;
    e.preventDefault();
    pick(next);
    refs.current[next]?.focus();
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") return;
    swipe.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) pick(active + (dx < 0 ? 1 : -1));
  }

  return (
    <div
      ref={box}
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label="Education library"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="flex items-center justify-between gap-3 mb-3 md:pr-1">
        <p className="flex items-center gap-2 text-[13px]" style={{ color: "#A8E4DF" }}>
          <span className="tabular-nums text-white/55">{String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
          <span aria-hidden className="text-white/25">·</span>
          <span className="md:hidden">Swipe to explore</span>
          <span className="hidden md:inline">Explore the library</span>
        </p>
        <div className="flex items-center gap-2">
          <Arrow dir={-1} onClick={() => pick(active - 1)} />
          <Arrow dir={1} onClick={() => pick(active + 1)} />
        </div>
      </div>

      <div className="rounded-[28px] bg-white overflow-hidden shadow-[0_40px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-white/10 grid md:grid-cols-[minmax(0,1fr)_206px]">
        {/* Slides (left on desktop, below the names on phones) */}
        <div
          className="order-2 md:order-1 min-w-0 overflow-hidden"
          style={{ touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { swipe.current = null; }}
          aria-live={rotating ? "off" : "polite"}
        >
          <div
            className="flex h-full"
            style={{
              transform: `translateX(-${active * 100}%)`,
              transition: reduced ? "none" : "transform 600ms cubic-bezier(.22,1,.36,1)",
            }}
          >
            {tabs.map((t, i) => (
              <div
                key={t.id}
                id={`${base}-panel-${i}`}
                role="tabpanel"
                aria-roledescription="slide"
                aria-labelledby={`${base}-tab-${i}`}
                aria-hidden={i !== active}
                inert={i !== active}
                className="w-full flex-shrink-0 min-w-0 p-6 md:p-7 min-h-[420px]"
              >
                <Panel tab={t} />
              </div>
            ))}
          </div>
        </div>

        {/* Section names: vertical on the right from md up, a scrolling row on phones */}
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Education library sections"
          onKeyDown={onKey}
          className="relative order-1 md:order-2 flex md:flex-col overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden gap-1 p-2 md:p-2.5 border-b md:border-b-0 md:border-l border-black/[0.07]"
          style={{ background: "#FAFAF8" }}
        >
          {tabs.map((t, i) => {
            const on = i === active;
            return (
              <button
                key={t.id}
                ref={(el) => { refs.current[i] = el; }}
                id={`${base}-tab-${i}`}
                role="tab"
                type="button"
                aria-selected={on}
                aria-controls={`${base}-panel-${i}`}
                tabIndex={on ? 0 : -1}
                onClick={() => pick(i)}
                className="relative overflow-hidden text-left rounded-xl px-4 py-3 md:py-3.5 flex-shrink-0 md:flex-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#248179]"
                style={{ background: on ? "#fff" : "transparent", boxShadow: on ? "0 1px 3px rgba(0,0,0,0.08)" : undefined }}
              >
                {on && <span aria-hidden className="hidden md:block absolute left-0 top-3 bottom-3 w-[3px] rounded-full bg-[#248179]" />}
                <span className="block text-[14px] leading-tight whitespace-nowrap" style={{ color: on ? "#262525" : "#5F5D5D" }}>{t.label}</span>
                <span className="block text-[12px] mt-1 tabular-nums whitespace-nowrap" style={{ color: on ? "#248179" : "#A7A5A5" }}>
                  <CountUp value={t.count} onLoad duration={1400} /> {t.unit}
                </span>
                {/* Time left on this slide while it is turning by itself */}
                {on && !stopped && !reduced && (
                  <span aria-hidden className="absolute left-3 right-3 bottom-1 h-[2px] rounded-full bg-black/[0.06] overflow-hidden">
                    <span
                      key={active}
                      className="block h-full bg-[#2E9E96] edu-timer"
                      style={{ animationDuration: `${ROTATE_MS}ms`, animationPlayState: rotating ? "running" : "paused" }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ═══ Hero ═══ */

export default function LabelHero({ index, tabs }: { index: HeroIndexEntry[]; tabs: HeroTab[] }) {
  /* Any touch, click or focus inside the hero (the search box included) stops the
     carousel turning by itself for the rest of the visit to this page. */
  const [stopped, setStopped] = useState(false);
  const stop = () => setStopped(true);
  return (
    <section className="relative overflow-hidden" style={{ background: "#0B2422" }} onPointerDownCapture={stop} onFocusCapture={stop}>
      <style>{`@keyframes edu-timer{from{transform:scaleX(0)}to{transform:scaleX(1)}}.edu-timer{transform-origin:left;animation:edu-timer linear both}@keyframes edu-fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.edu-fade{animation:edu-fade .35s ease-out}@keyframes edu-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}.edu-bob{animation:edu-bob 1.4s ease-in-out infinite}@keyframes edu-ping{75%,100%{transform:scale(2.2);opacity:0}}.edu-ping{animation:edu-ping 1.6s cubic-bezier(0,0,.2,1) infinite;opacity:.6}@keyframes edu-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}.edu-rise{animation:edu-rise .9s cubic-bezier(.22,1,.36,1) both}@keyframes edu-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}.edu-float{animation:edu-float 7s ease-in-out 1.4s infinite}@media (prefers-reduced-motion:reduce){.edu-fade,.edu-bob,.edu-ping,.edu-rise,.edu-float{animation:none}}`}</style>

      {/* Atmosphere: two soft glows and a faint ingredient-list texture */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 right-[-10%] w-[720px] h-[720px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(46,158,150,0.35), transparent)" }} />
        <div className="absolute -bottom-56 -left-40 w-[620px] h-[620px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(253,97,88,0.14), transparent)" }} />
        <p
          className="absolute inset-0 text-[13px] leading-[2.1] tracking-[0.22em] text-white/[0.035] break-words p-6 select-none"
          style={{ maskImage: "linear-gradient(180deg, transparent 0%, #000 30%, #000 70%, transparent 100%)", WebkitMaskImage: "linear-gradient(180deg, transparent 0%, #000 30%, #000 70%, transparent 100%)" }}
        >
          {INCI_TEXTURE.repeat(14)}
        </p>
      </div>

      <div className="relative max-w-[1200px] mx-auto px-4 md:px-16 pt-10 md:pt-14 pb-16 md:pb-20 grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_560px] gap-12 xl:gap-14 items-center">
        <div>
          <p className="edu-rise inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] uppercase tracking-[0.14em] border border-white/15" style={{ color: "#80d5cc" }}>
            <span aria-hidden className="w-1.5 h-1.5 rounded-full bg-[#80d5cc]" /> Education
          </p>
          <h1 className="edu-rise font-display text-white text-[44px] sm:text-[60px] xl:text-[64px] leading-[1] tracking-[-0.025em] mt-6" style={{ fontWeight: 300, color: "#fff", animationDelay: "0.08s" }}>
            The answer is <br className="hidden sm:block xl:hidden" /><span className="italic" style={{ color: "#80d5cc" }}>on the label.</span>
          </h1>
          <p className="edu-rise text-white/75 text-[17px] md:text-[18px] leading-[1.65] mt-6 max-w-[480px]" style={{ animationDelay: "0.2s" }}>
            The front of the pack sells a story. The back tells the truth. Learn to read it,
            ingredient by ingredient and claim by claim, with every source in the open.
          </p>
          <div className="relative z-30 mt-9 edu-rise" style={{ animationDelay: "0.3s" }}>
            <IngredientSearch entries={index} />
          </div>
        </div>

        <div className="edu-rise min-w-0" style={{ animationDelay: "0.35s" }}>
          <div className="edu-float min-w-0">
            <LibraryCarousel tabs={tabs} stopped={stopped} onStop={stop} />
          </div>
        </div>
      </div>
    </section>
  );
}
