'use client';

/* ────────────────────────────────────────────────────────────────
   FOR BRANDS · one page for brands: certification, the founder community and
   the founder network, with a sticky bar that jumps between them.
   Certification is a voluntary private scheme that is not yet accredited: the
   wording comes from Disclosures.tsx and links from site-links.ts.
   Content from the "For Brands v2" canvas artboard; design, motion and
   interaction carried over from the first preview:
   - Hero sample assessment that scans claim by claim (before / after fixes).
   - Three ways we help: cards that jump to their section.
   - Certification: cursor spotlight + "we check" convergence diagram.
   - 20-gate bar with a sample product run, expandable gate areas.
   - Deliverables with small animated pictures, auto-advancing steps,
     pilot CTA, live-typing founder chat, directory, FAQ.
   One link to the standard only (under the gates), by request.
──────────────────────────────────────────────────────────────── */

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ACCREDITATION_FULL, FRAMEWORK_DISCLOSURE, PUBLIC_REVIEW_DISCLOSURE } from '@/components/standard/Disclosures';
import { PACKAGING_VENDOR_FORM_URL, WHATSAPP_FOUNDER_COMMUNITY_URL } from '@/lib/site-links';
import {
  AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform,
} from 'framer-motion';

const TEAL = '#248179';
const TEAL_DARK = '#1D5550';
const INK = '#262525';
const NEON = '#D6FF3E';
const CREAM = '#F9F8F7';
const MINT = '#EDF8F7';
const LINE = '#E5DFD6';
const OK = '#1F8A4C';
const AMBER = '#C9930E';
const RED = '#C0392B';
const SERIF = 'var(--font-display)'; // Cooper BT (brand)
const EASE = [0.22, 1, 0.36, 1] as const;

const WHATSAPP_INVITE = WHATSAPP_FOUNDER_COMMUNITY_URL;
const VENDOR_FORM = PACKAGING_VENDOR_FORM_URL;

const openForm = () => window.dispatchEvent(new Event('openCertifyForm'));

/* ── shared bits ─────────────────────────────────────────────── */

const H2 = 'text-[28px] md:text-[42px] leading-[1.1] tracking-[-0.015em]';
const SECTION = 'max-w-[1160px] mx-auto px-5 md:px-6 py-10 md:py-16';

function Eyebrow({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <p className="text-[10.5px] md:text-[11px] font-bold tracking-[0.18em] uppercase mb-2.5 md:mb-4" style={{ color: dark ? NEON : TEAL }}>
      {children}
    </p>
  );
}

function Heading({ children, className = '', dark, as: Tag = 'h2' }: { children: ReactNode; className?: string; dark?: boolean; as?: 'h1' | 'h2' }) {
  return (
    <Tag className={`${H2} ${className}`} style={{ fontFamily: SERIF, fontWeight: 300, color: dark ? '#fff' : INK }}>
      {children}
    </Tag>
  );
}

function Reveal({ children, delay = 0, y = 24, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -80px 0px' }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/* Neon marker that sweeps in behind text (wraps cleanly across lines). */
function Highlight({ children, delay = 0.2 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -60px 0px' });
  return (
    <motion.span
      ref={ref}
      className="inline px-1"
      style={{
        backgroundImage: `linear-gradient(${NEON}, ${NEON})`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'left center',
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
      }}
      initial={{ backgroundSize: '0% 100%', color: '#ffffff' }}
      animate={inView ? { backgroundSize: '100% 100%', color: INK } : {}}
      transition={{ duration: 0.8, ease: EASE, delay }}
    >
      {children}
    </motion.span>
  );
}

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <motion.svg width="14" height="14" viewBox="0 0 16 16" fill="none" animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3 }} aria-hidden className="shrink-0">
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </motion.svg>
  );
}

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  shield: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z M9 12l2 2 4-4',
  people: 'M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20 M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35 M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
  box: 'M21 8l-9-5-9 5 9 5 9-5z M3 8v8l9 5 9-5V8 M12 13v8',
  panel: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M17 11a3 3 0 1 0 0-6 M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1 M17 15a4 4 0 0 1 4 4v1',
  scale: 'M12 3v18 M5 21h14 M6 7h12 M6 7l-3 7a3 3 0 0 0 6 0L6 7z M18 7l-3 7a3 3 0 0 0 6 0l-3-7z',
  pulse: 'M3 12h4l3-8 4 16 3-8h4',
};

function PrimaryButton({ children, onClick, href, neon, full }: { children: ReactNode; onClick?: () => void; href?: string; neon?: boolean; full?: boolean }) {
  const cls = `group relative overflow-hidden inline-flex items-center justify-center gap-2.5 rounded-lg px-6 py-3 md:py-3.5 text-[14px] font-semibold transition-transform active:scale-[0.98] ${full ? 'w-full' : ''}`;
  const style = { background: neon ? NEON : TEAL, color: neon ? INK : '#fff' };
  const inner = (
    <>
      <span
        aria-hidden
        className="absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-20deg] opacity-0 group-hover:opacity-100 group-hover:left-[120%] transition-all duration-700"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)' }}
      />
      <span className="relative">{children}</span>
      {!neon && <span className="relative"><Arrow /></span>}
    </>
  );
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>{inner}</a>
    : <button onClick={onClick} className={cls} style={style}>{inner}</button>;
}

/* The real TCS Certified mark (public/images/certified-badge.png). */
function Seal({ size = 64, spin = false }: { size?: number; spin?: boolean }) {
  return (
    <motion.div
      style={{ width: size, height: size, filter: 'drop-shadow(0 10px 22px rgba(36,129,121,0.28))' }}
      animate={spin ? { scale: 1.08, rotate: -6 } : { scale: 1, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      className="relative shrink-0"
    >
      <Image src="/images/certified-badge.png" alt="The Clean Sheet Certified mark" fill sizes={`${size * 2}px`} className="object-contain" />
    </motion.div>
  );
}

/* ── 1. HERO ─────────────────────────────────────────────────── */

type Tone = 'ok' | 'amber' | 'red';
const TONE: Record<Tone, string> = { ok: OK, amber: AMBER, red: RED };

const SAMPLE = [
  { claim: '10% Niacinamide', before: { tone: 'ok' as Tone, text: 'Concentration evidence accepted' }, after: { tone: 'ok' as Tone, text: 'Concentration evidence accepted' }, why: 'Certificate of analysis from three batches matches the 10% declared on pack.' },
  { claim: 'Dermatologist tested', before: { tone: 'ok' as Tone, text: 'Test report accepted' }, after: { tone: 'ok' as Tone, text: 'Test report accepted' }, why: 'Patch test report from an accredited lab, on the finished product as sold.' },
  { claim: 'Suitable for sensitive skin', before: { tone: 'amber' as Tone, text: 'More evidence required' }, after: { tone: 'ok' as Tone, text: 'Evidence accepted' }, why: 'The panel did not include self-declared sensitive skin. A targeted panel closes the gap.' },
  { claim: 'Visible results in 7 days', before: { tone: 'red' as Tone, text: 'Study does not support 7 days' }, after: { tone: 'ok' as Tone, text: 'Reworded to “in 4 weeks”' }, why: 'The study measured at week 4 only. The claim was changed to match the evidence.' },
  { claim: 'Manufacturing quality', before: { tone: 'amber' as Tone, text: 'More batch records required' }, after: { tone: 'ok' as Tone, text: 'Batch records accepted' }, why: 'Only one batch record was shared. The standard asks for three consecutive batches.' },
];

function ScoreRing({ value, total }: { value: number; total: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const pct = value / total;
  const color = pct === 1 ? OK : pct >= 0.6 ? AMBER : RED;
  return (
    <div className="relative w-11 h-11 shrink-0">
      <svg viewBox="0 0 44 44" className="w-11 h-11 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(0,0,0,0.07)" strokeWidth="4" />
        <motion.circle cx="22" cy="22" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.9, ease: EASE }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[11px] font-bold" style={{ color: INK }}>{value}/{total}</span>
    </div>
  );
}

function SampleAssessment() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<'before' | 'after'>('before');
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const [run, setRun] = useState(0);

  // Each mode switch or replay restarts the scan: the first timer tick resets it.
  useEffect(() => {
    if (reduce) return;
    let i = 1;
    const t = setInterval(() => { setTick(i); i += 1; if (i > SAMPLE.length) clearInterval(t); }, 620);
    const z = setTimeout(() => setTick(0), 0);
    return () => { clearInterval(t); clearTimeout(z); };
  }, [mode, run, reduce]);

  const scanned = reduce ? SAMPLE.length : tick;
  const done = scanned >= SAMPLE.length;
  const supported = SAMPLE.filter((r) => r[mode].tone === 'ok').length;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), { stiffness: 150, damping: 20 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 150, damping: 20 });

  return (
    <motion.div initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 }} style={{ perspective: 1200 }}>
      <motion.div
        onMouseMove={(e) => {
          if (reduce) return;
          const r = e.currentTarget.getBoundingClientRect();
          mx.set((e.clientX - r.left) / r.width - 0.5);
          my.set((e.clientY - r.top) / r.height - 0.5);
        }}
        onMouseLeave={() => { mx.set(0); my.set(0); }}
        style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
        className="relative rounded-2xl bg-white border border-black/10 p-4 md:p-6 shadow-[0_30px_80px_-30px_rgba(36,129,121,0.35),0_8px_24px_-12px_rgba(0,0,0,0.12)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 md:mb-4">
          <span className="text-[10px] font-bold tracking-[0.14em] uppercase px-3 py-1.5 rounded-full" style={{ background: '#D4F2EF', color: TEAL_DARK }}>
            <span className="sm:hidden">Sample</span><span className="hidden sm:inline">Sample assessment</span>
          </span>
          <div className="flex items-center gap-1 p-0.5 rounded-full bg-black/[0.05] text-[11px] font-medium" role="tablist" aria-label="Assessment state">
            {(['before', 'after'] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setOpen(null); }} className="relative px-3 py-1 rounded-full transition-colors" style={{ color: mode === m ? '#fff' : '#5F5D5D' }}>
                {mode === m && <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-full" style={{ background: TEAL }} transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                <span className="relative">{m === 'before' ? 'First review' : 'After fixes'}</span>
              </button>
            ))}
          </div>
        </div>

        <h3 className="text-[19px] md:text-[22px] mb-2 md:mb-3" style={{ fontFamily: SERIF, fontWeight: 300, color: INK }}>10% Niacinamide Serum</h3>

        <ul className="relative">
          {SAMPLE.map((row, i) => {
            const state = row[mode];
            const isDone = i < scanned;
            const isScanning = i === scanned && !done;
            const isOpen = open === i;
            return (
              <li key={row.claim} className="border-t border-black/[0.08]">
                <button onClick={() => isDone && setOpen(isOpen ? null : i)} className="relative w-full flex flex-col items-start gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3.5 text-left" aria-expanded={isOpen} disabled={!isDone}>
                  {isScanning && (
                    <motion.span aria-hidden className="absolute inset-0 rounded-md" style={{ background: 'linear-gradient(90deg, transparent, rgba(36,129,121,0.12), transparent)' }} initial={{ x: '-100%' }} animate={{ x: '100%' }} transition={{ duration: 0.6, ease: 'linear' }} />
                  )}
                  <span className="relative text-[13px] sm:text-[13.5px] font-semibold" style={{ color: INK }}>{row.claim}</span>
                  <span className="relative flex items-center gap-2 text-[12px] sm:text-[12.5px] text-left sm:text-right sm:shrink-0">
                    <AnimatePresence mode="wait" initial={false}>
                      {isDone ? (
                        <motion.span key={`${mode}-${i}-done`} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="flex items-center gap-2" style={{ color: state.tone === 'amber' ? '#8A6508' : TONE[state.tone] }}>
                          <motion.span className="w-2 h-2 rounded-full" style={{ background: TONE[state.tone] }} initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ duration: 0.45 }} />
                          {state.text}
                        </motion.span>
                      ) : (
                        <motion.span key={`${mode}-${i}-wait`} exit={{ opacity: 0 }} className="flex items-center gap-2 text-black/35">
                          {isScanning ? (
                            <>
                              <motion.span className="w-3 h-3 rounded-full border-2" style={{ borderColor: `${TEAL} transparent ${TEAL} ${TEAL}` }} animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }} />
                              Reviewing evidence…
                            </>
                          ) : (
                            <span className="inline-block w-28 h-2 rounded bg-black/[0.06]" />
                          )}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden text-[12.5px] leading-relaxed text-black/60 -mt-1 pb-3 pr-6">
                      {row.why}
                    </motion.p>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-black/[0.08] pt-3 md:pt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ScoreRing value={done ? supported : 0} total={SAMPLE.length} />
            <div className="text-[12px] leading-snug">
              <p className="font-semibold" style={{ color: INK }}>{done ? (supported === SAMPLE.length ? 'Ready for the remaining gates' : `${SAMPLE.length - supported} gaps to close`) : 'Reviewing…'}</p>
              <p className="text-black/50">{done ? 'Tap a row to see why' : 'Claim by claim, against evidence'}</p>
            </div>
          </div>
          <button onClick={() => { setOpen(null); setRun((r) => r + 1); }} className="text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-70" style={{ color: TEAL }}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden><path d="M13.5 8A5.5 5.5 0 1 1 8 2.5c1.8 0 3.3.9 4.3 2.2M13 2v3h-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Replay
          </button>
        </div>
        <p className="text-[10.5px] md:text-[11px] text-black/45 mt-3 md:mt-4">Demonstration only. Not an actual assessment or certification decision.</p>
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const lines: { text: string; teal?: boolean }[] = [
    { text: 'Build a brand' },
    { text: 'worth believing in.', teal: true },
  ];
  const words = lines.flatMap((l) => l.text.split(' ').map((w) => ({ w, teal: l.teal })));
  return (
    <section className="relative overflow-hidden bg-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <motion.div className="absolute -top-40 right-[-10%] w-[640px] h-[640px] rounded-full blur-3xl opacity-40" style={{ background: 'radial-gradient(circle, #A8E4DF 0%, transparent 65%)' }} animate={{ x: [0, -40, 0], y: [0, 30, 0] }} transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }} />
        <div className="absolute inset-0 opacity-[0.35]" style={{ backgroundImage: 'radial-gradient(rgba(36,129,121,0.18) 1px, transparent 1px)', backgroundSize: '26px 26px', maskImage: 'linear-gradient(to bottom, black, transparent 80%)' }} />
      </div>

      <div className="relative max-w-[1160px] mx-auto px-5 md:px-6 pt-6 pb-10 md:pt-12 md:pb-16 grid md:grid-cols-[1.05fr_1fr] gap-8 md:gap-14 items-center">
        <div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="text-[11px] font-bold tracking-[0.18em] uppercase mb-3 md:mb-5" style={{ color: TEAL }}>
            For brands
          </motion.p>
          <h1 className="text-[36px] md:text-[60px] leading-[1.04] tracking-[-0.02em] mb-4 md:mb-6 [text-wrap:balance]" style={{ fontFamily: SERIF, fontWeight: 300, color: INK }}>
            {words.map(({ w, teal }, i) => [
              i > 0 ? ' ' : null,
              <motion.span key={i} className="inline-block" style={{ color: teal ? TEAL : INK }} initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 + i * 0.07 }}>
                {w}
              </motion.span>,
            ])}
          </h1>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.7, ease: EASE }}>
            <p className="text-[15px] md:text-[18px] leading-relaxed text-black/70 max-w-[520px] mb-5 md:mb-8">
              Independent certification for your products, an invite-only circle of founders, and the industry contacts to build with.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
              <PrimaryButton onClick={openForm}>Join the founding pilot</PrimaryButton>
            </div>
          </motion.div>
        </div>
        <SampleAssessment />
      </div>
    </section>
  );
}

/* ── 2. THREE WAYS ───────────────────────────────────────────── */

const WAYS = [
  {
    n: '01', k: 'TCCS Certification', t: 'Make your product evidence count.',
    d: 'Independent assessment of your formula, testing and claims, turned into a public record shoppers can read.',
    link: { l: 'Explore certification', href: '#certification' },
    img: { src: '/images/brands/certification-seal.webp', alt: 'The Clean Sheet certification seal (sample)', kind: 'seal' as const },
  },
  {
    n: '02', k: 'Founder Community', t: 'Build alongside people who get it.',
    d: 'A private circle of founders trading honest lessons on formulation, claims, testing and distribution.',
    link: { l: 'See the community', href: '#community' },
    img: { src: '/images/brands/founders-blurred.webp', alt: 'Founders in the community, faces blurred', kind: 'founders' as const },
  },
  {
    n: '03', k: 'Founder Network', t: 'Good vendors shouldn’t be hard to find.',
    d: 'A founder-recommended directory of manufacturers, packaging and industry partners. Starting with packaging.',
    link: { l: 'Explore the network', href: '#network' },
    img: { src: '/images/brands/manufacturing-line.webp', alt: 'Cosmetics manufacturing line', kind: 'photo' as const },
  },
];

function WayCard({ w, i }: { w: (typeof WAYS)[number]; i: number }) {
  return (
    <Reveal delay={i * 0.08} className="h-full snap-start shrink-0 w-[82%] sm:w-[60%] md:w-auto">
      <motion.article
        whileHover={{ y: -6 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="group relative h-full rounded-2xl border bg-white flex flex-col overflow-hidden hover:shadow-[0_28px_60px_-30px_rgba(36,129,121,0.55)] transition-shadow"
        style={{ borderColor: LINE }}
      >
        <div className="relative h-[150px] md:h-[210px] overflow-hidden" style={{ background: w.img.kind === 'seal' ? '#E3F1EF' : '#EEE' }}>
          {w.img.kind === 'seal' ? (
            <div className="absolute inset-0 grid place-items-center">
              <motion.div className="relative h-[130px] w-[130px] md:h-[190px] md:w-[190px] transition-transform duration-700 ease-out group-hover:rotate-[-8deg] group-hover:scale-105" style={{ filter: 'drop-shadow(0 14px 26px rgba(36,129,121,0.28))' }}>
                <Image src={w.img.src} alt={w.img.alt} fill sizes="200px" className="object-contain" />
              </motion.div>
            </div>
          ) : (
            <Image src={w.img.src} alt={w.img.alt} fill sizes="(min-width: 768px) 380px, 82vw" className={`object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06] ${w.img.kind === 'founders' ? 'scale-[1.12] group-hover:scale-[1.18]' : ''}`} />
          )}
          {w.img.kind === 'founders' && (
            <a href={WHATSAPP_INVITE} target="_blank" rel="noopener noreferrer" className="absolute z-10 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 md:px-6 md:py-3 text-[13.5px] md:text-[14px] font-semibold shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35)] transition-transform duration-300 hover:scale-105" style={{ color: INK }}>
              Request invite
            </a>
          )}
        </div>
        <div className="p-4 md:p-7 flex flex-col flex-1">
          <p className="text-[10.5px] md:text-[11px] font-bold tracking-[0.18em] uppercase mb-2 md:mb-3" style={{ color: TEAL }}>{w.n} · {w.k}</p>
          <h3 className="text-[21px] md:text-[26px] leading-[1.15] tracking-[-0.01em] mb-2 md:mb-3" style={{ fontFamily: SERIF, fontWeight: 300, color: INK }}>{w.t}</h3>
          <p className="text-[13.5px] md:text-[15px] leading-snug md:leading-relaxed text-black/65 mb-4 md:mb-6">{w.d}</p>
          <a href={w.link.href} className="mt-auto self-start inline-flex items-center gap-1.5 text-[14px] font-semibold underline underline-offset-[5px] decoration-1 hover:decoration-2 min-h-[36px] after:absolute after:inset-0 after:content-['']" style={{ color: INK }}>
            {w.link.l}
          </a>
        </div>
      </motion.article>
    </Reveal>
  );
}

export function ThreeWays() {
  return (
    <section className="bg-white">
      <div className="max-w-[1160px] mx-auto px-5 md:px-6 pb-10 md:pb-16">
        <Reveal><Heading className="mb-4 md:mb-8 max-w-[640px]">Three ways we can help you build.</Heading></Reveal>
        <div className="-mx-5 px-5 md:mx-0 md:px-0 flex md:grid md:grid-cols-3 gap-3 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory scroll-px-5 pb-2 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {WAYS.map((w, i) => <WayCard key={w.n} w={w} i={i} />)}
        </div>
        <p className="md:hidden text-[11px] text-black/45 mt-2">Swipe for more →</p>
      </div>
    </section>
  );
}

/* ── 3. CERTIFICATION (dark) ─────────────────────────────────── */

const CONCERNS = [
  { k: 'Manufacturer', q: 'Is it delivering the formulation and quality you intended?' },
  { k: 'Testing', q: 'Did you run the right tests, or the ones you were recommended?' },
  { k: 'Claims', q: 'Can you substantiate every claim on pack, site and ads?' },
  { k: 'Hidden risk', q: 'Which documentation gaps has your team yet to see?' },
  { k: 'Trust', q: 'Why should a shopper believe more than your own word?' },
  { k: 'Differentiation', q: 'If you invested more in quality, how do you show it?' },
];

function WeCheck() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const nodes = [
    { y: 40, label: 'Manufacturer', sub: 'makes it' },
    { y: 130, label: 'Laboratory', sub: 'tests it' },
    { y: 220, label: 'Marketing', sub: 'sells it' },
  ];
  return (
    <div ref={ref} className="w-full max-w-[290px] md:max-w-[420px] mx-auto md:mx-0">
      <svg viewBox="0 0 400 260" className="w-full h-auto" role="img" aria-label="Manufacturer, laboratory and marketing each own one part. The Clean Sheet checks that it all adds up.">
        {nodes.map((n, i) => {
          const path = `M 130 ${n.y} C 230 ${n.y}, 230 130, 300 130`;
          return (
            <g key={n.label}>
              <motion.path d={path} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeDasharray="4 5" initial={{ pathLength: 0 }} animate={{ pathLength: inView ? 1 : 0 }} transition={{ duration: 1.1, delay: 0.2 + i * 0.2, ease: EASE }} />
              <motion.circle r="3" fill={NEON} initial={{ opacity: 0 }} animate={inView ? { opacity: [0, 1, 1, 0], offsetDistance: ['0%', '100%'] } : {}} transition={{ duration: 2.4, delay: 1.4 + i * 0.5, repeat: Infinity, repeatDelay: 1.2, ease: 'easeInOut' }} style={{ offsetPath: `path("${path}")` } as React.CSSProperties} />
              <motion.g initial={{ opacity: 0, x: -10 }} animate={{ opacity: inView ? 1 : 0, x: inView ? 0 : -10 }} transition={{ delay: i * 0.15, duration: 0.6 }}>
                <rect x="0" y={n.y - 22} width="130" height="44" rx="10" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" />
                <text x="65" y={n.y - 2} textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600" fontFamily="Helvetica Neue, Arial">{n.label}</text>
                <text x="65" y={n.y + 14} textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="11" fontFamily="Helvetica Neue, Arial">{n.sub}</text>
              </motion.g>
            </g>
          );
        })}
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: inView ? 1 : 0, opacity: inView ? 1 : 0 }} transition={{ delay: 1.2, type: 'spring', stiffness: 200, damping: 14 }} style={{ transformOrigin: '340px 130px' }}>
          <motion.circle cx="340" cy="130" r="40" fill="none" stroke={NEON} strokeWidth="2" style={{ transformOrigin: '340px 130px', transformBox: 'view-box' }} animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }} transition={{ duration: 2.4, repeat: Infinity }} />
          <circle cx="340" cy="130" r="40" fill={NEON} />
          <text x="340" y="126" textAnchor="middle" fill={INK} fontSize="12" fontWeight="700" fontFamily="Helvetica Neue, Arial">We check</text>
          <text x="340" y="142" textAnchor="middle" fill={INK} fontSize="12" fontWeight="700" fontFamily="Helvetica Neue, Arial">it adds up</text>
        </motion.g>
      </svg>
    </div>
  );
}

export function Certification() {
  const [pos, setPos] = useState({ x: -999, y: -999 });
  return (
    <section
      id="certification"
      className="relative overflow-hidden scroll-mt-[118px] md:scroll-mt-[140px]"
      style={{ background: INK }}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos({ x: e.clientX - r.left, y: e.clientY - r.top }); }}
      onMouseLeave={() => setPos({ x: -999, y: -999 })}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(420px circle at ${pos.x}px ${pos.y}px, rgba(214,255,62,0.08), transparent 60%)` }} />
      <div className={`relative ${SECTION}`}>
        <div className="grid md:grid-cols-[1.3fr_1fr] gap-4 md:gap-10 items-center mb-6 md:mb-10">
          <Reveal>
            <Eyebrow dark>TCCS Certification</Eyebrow>
            <h2 className="text-[32px] md:text-[56px] leading-[1.05] text-white mb-3 md:mb-5" style={{ fontFamily: SERIF, fontWeight: 300 }}>
              Proof that <Highlight>sets you apart.</Highlight>
            </h2>
            <p className="text-[15px] md:text-[18px] leading-relaxed text-white/75 max-w-[560px]">
              Your manufacturer makes the product. Your lab tests it. Your marketing team sells it. We check that it all adds up.
            </p>
          </Reveal>
          <WeCheck />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-4 md:gap-x-10">
          {CONCERNS.map((c, i) => (
            <Reveal key={c.k} delay={i * 0.07}>
              <div className="group relative border-t border-white/15 pt-3 pb-5 md:pt-4 md:pb-8 cursor-default">
                <span aria-hidden className="absolute top-[-1px] left-0 h-[2px] w-0 group-hover:w-full transition-all duration-500" style={{ background: NEON }} />
                <p className="text-[10px] md:text-[11px] font-bold tracking-[0.16em] uppercase mb-1.5 md:mb-2" style={{ color: NEON }}>{c.k}</p>
                <p className="text-[13.5px] md:text-[15px] leading-snug md:leading-relaxed text-white/85 group-hover:text-white transition-colors">{c.q}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 4. WHY INDEPENDENT ──────────────────────────────────────── */

const PRINCIPLES = [
  { icon: ICONS.panel, t: 'Independent expert panel', d: 'Formulation, toxicology, quality and claims specialists.' },
  { icon: ICONS.scale, t: 'Brands fund assessments, never verdicts', d: 'The outcome rests on evidence alone.' },
  { icon: ICONS.pulse, t: 'Status can be suspended or revoked', d: 'Certification holds only while the evidence does.' },
];

export function Principles() {
  return (
    <section style={{ background: MINT }}>
      <div className="max-w-[1160px] mx-auto px-5 md:px-6 py-7 md:py-12 grid md:grid-cols-3 gap-4 md:gap-8">
        {PRINCIPLES.map((p, i) => (
          <Reveal key={p.t} delay={i * 0.08}>
            <div className="flex gap-3 md:gap-4 items-start">
              <motion.span whileHover={{ rotate: -8, scale: 1.08 }} className="w-10 h-10 md:w-11 md:h-11 rounded-xl grid place-items-center shrink-0 bg-white" style={{ color: TEAL, boxShadow: '0 6px 16px -10px rgba(36,129,121,0.6)' }}>
                <Icon d={p.icon} size={20} />
              </motion.span>
              <div>
                <p className="text-[14.5px] md:text-[16.5px] font-semibold leading-snug" style={{ color: INK }}>{p.t}</p>
                <p className="text-[13px] md:text-[14.5px] leading-snug mt-0.5" style={{ color: TEAL_DARK }}>{p.d}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ── 5. TWENTY GATES ─────────────────────────────────────────── */

const AREAS = [
  { n: '01', name: 'Legal status & market classification', gates: ['Product & market classification', 'Formula & ingredient legality'] },
  { n: '02', name: 'Formula & finished-product safety', gates: ['Finished-product safety assessment', 'Impurity & contaminant control', 'Microbiological quality', 'Preservation effectiveness', 'Local tolerance strategy', 'Population & exposure overlay', 'Nanomaterial & particle assessment'] },
  { n: '03', name: 'Manufacturing quality & traceability', gates: ['Cosmetic GMP', 'Batch identity & release', 'Stability programme', 'Packaging compatibility', 'Label & consumer information', 'Supplier & change control'] },
  { n: '04', name: 'Claims & consumer information', gates: ['Claim-to-evidence matrix', 'Digital & physical label parity'] },
  { n: '05', name: 'Evidence provenance & governance', gates: ['Post-market surveillance', 'Evidence provenance & lab competence', 'Certification decision & surveillance'] },
];
const ALL_GATES = AREAS.flatMap((a, ai) => a.gates.map((g) => ({ g, area: ai })));
const GAP_INDEX = ALL_GATES.findIndex((x) => x.g === 'Stability programme');

type RunState = 'idle' | 'running' | 'gap' | 'fixing' | 'passed';

function GateRunner({ hoverArea, setHoverArea }: { hoverArea: number | null; setHoverArea: (a: number | null) => void }) {
  const [state, setState] = useState<RunState>('idle');
  const [progress, setProgress] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); };
  useEffect(() => stop, []);

  const run = useCallback((from: number, until: number, next: RunState) => {
    stop();
    let i = from;
    timer.current = setInterval(() => { i += 1; setProgress(i); if (i >= until) { stop(); setState(next); } }, 110);
  }, []);

  const start = () => {
    if (state === 'gap') { setState('fixing'); run(GAP_INDEX, ALL_GATES.length, 'passed'); return; }
    setProgress(0); setState('running'); run(0, GAP_INDEX, 'gap');
  };

  const statusFor = (i: number): 'pass' | 'gap' | 'todo' => {
    if (state === 'idle') return 'todo';
    if (i < progress) return 'pass';
    if (state === 'gap' && i === GAP_INDEX) return 'gap';
    return 'todo';
  };

  const label = state === 'idle' ? 'Run a sample product through the gates' : state === 'running' || state === 'fixing' ? 'Checking…' : state === 'gap' ? 'Close the gap and re-run' : 'Run again';

  return (
    <div className="rounded-2xl border border-black/10 bg-white p-4 md:p-6 mb-5 md:mb-8">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 mb-4">
        <div className="min-h-[56px] sm:min-h-[40px] flex-1">
          <AnimatePresence mode="wait">
            <motion.p key={state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-[13px] md:text-[14px] leading-snug" style={{ color: INK }}>
              {state === 'idle' && <>Each square is one gate. <span className="text-black/55"><span className="md:hidden">Tap</span><span className="hidden md:inline">Hover</span> an area below to find its gates.</span></>}
              {(state === 'running' || state === 'fixing') && <>Gate {Math.min(progress + 1, 20)} of 20 · <span className="text-black/55">{ALL_GATES[Math.min(progress, 19)].g}</span></>}
              {state === 'gap' && <><span className="font-semibold" style={{ color: '#8A6508' }}>Gap found at gate {GAP_INDEX + 1}: {ALL_GATES[GAP_INDEX].g}.</span> <span className="text-black/55">Stability data covers 3 months, not the shelf life claimed. One gap stops certification.</span></>}
              {state === 'passed' && <><span className="font-semibold" style={{ color: OK }}>All 20 gates passed.</span> <span className="text-black/55">The product earns its mark and a public proof record.</span></>}
            </motion.p>
          </AnimatePresence>
        </div>
        <button onClick={start} disabled={state === 'running' || state === 'fixing'} className="w-full sm:w-auto shrink-0 rounded-lg px-4 py-2.5 text-[13px] font-semibold transition-all disabled:opacity-50" style={{ background: state === 'gap' ? AMBER : TEAL, color: '#fff' }}>
          {label}
        </button>
      </div>

      <div className="flex gap-[3px] md:gap-2" onMouseLeave={() => setHoverArea(null)}>
        {ALL_GATES.map((gate, i) => {
          const s = statusFor(i);
          const dim = hoverArea !== null && hoverArea !== gate.area;
          const bg = s === 'pass' ? OK : s === 'gap' ? AMBER : hoverArea === gate.area ? TEAL : `rgba(36,129,121,${0.12 + gate.area * 0.05})`;
          return (
            <motion.div key={gate.g} title={`Gate ${i + 1}: ${gate.g}`} onMouseEnter={() => setHoverArea(gate.area)} className="relative flex-1 h-8 md:h-12 rounded-[4px] md:rounded-md cursor-help" animate={{ background: bg, opacity: dim ? 0.3 : 1, scale: s === 'gap' ? [1, 1.15, 1] : 1 }} transition={{ duration: s === 'gap' ? 0.6 : 0.25, repeat: s === 'gap' ? Infinity : 0, repeatDelay: 0.6 }} style={{ marginLeft: i > 0 && ALL_GATES[i - 1].area !== gate.area ? 6 : 0 }}>
              {s === 'pass' && (
                <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} viewBox="0 0 16 16" className="absolute inset-0 m-auto w-2.5 h-2.5 md:w-3.5 md:h-3.5" fill="none">
                  <path d="M3.5 8.5l3 3 6-7" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </motion.svg>
              )}
              {s === 'gap' && <span className="absolute inset-0 grid place-items-center text-white font-bold text-[13px]">!</span>}
            </motion.div>
          );
        })}
      </div>
      <div className="flex gap-[3px] md:gap-2 mt-2 text-[10px] font-semibold tracking-wide text-black/40">
        {AREAS.map((a, ai) => (
          <span key={a.n} style={{ flex: a.gates.length, marginLeft: ai ? 6 : 0 }} className={hoverArea === ai ? 'text-[#248179]' : ''}>{a.n}</span>
        ))}
      </div>

      <AnimatePresence>
        {state === 'passed' && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="flex items-center gap-3 pt-5">
              <motion.div initial={{ rotate: -90, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
                <Seal size={64} />
              </motion.div>
              <p className="text-[12.5px] md:text-[13px] text-black/60">Demonstration only. A real outcome depends on your product&apos;s evidence.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AreaCard({ area, index, hovered, onHover }: { area: (typeof AREAS)[number]; index: number; hovered: boolean; onHover: (a: number | null) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Reveal delay={index * 0.08} className={index === AREAS.length - 1 ? 'col-span-2 lg:col-span-1' : undefined}>
      <motion.div
        onMouseEnter={() => onHover(index)}
        onMouseLeave={() => onHover(null)}
        animate={{ y: hovered ? -4 : 0, boxShadow: hovered ? '0 18px 40px -18px rgba(36,129,121,0.45)' : '0 6px 18px -12px rgba(36,129,121,0.25)' }}
        className="rounded-xl md:rounded-2xl border bg-white p-3.5 md:p-5 h-full flex flex-col"
        style={{ borderColor: hovered ? TEAL : '#C9EDE9' }}
      >
        <div className="flex items-baseline justify-between mb-2 md:mb-3">
          <span className="text-[26px] md:text-[34px] leading-none" style={{ fontFamily: SERIF, fontWeight: 300, color: TEAL }}>{area.n}</span>
          <span className="text-[11px] text-black/55">{area.gates.length} gates</span>
        </div>
        <p className="text-[13px] md:text-[14px] font-semibold leading-snug mb-3 md:mb-4 md:min-h-[60px]" style={{ color: INK }}>{area.name}</p>
        <AnimatePresence initial={false}>
          {open && (
            <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
              {area.gates.map((g, gi) => (
                <motion.li key={g} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * gi }} className="text-[12px] md:text-[12.5px] leading-snug text-black/70 py-1.5 md:py-2 border-t border-black/[0.07] flex gap-2">
                  <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: TEAL }} />
                  {g}
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-auto pt-2.5 md:pt-3 border-t border-black/[0.07] flex items-center justify-between text-[12px] md:text-[12.5px] font-semibold min-h-[36px]" style={{ color: TEAL }}>
          {open ? 'Hide gates' : 'See gates'} <Chevron open={open} />
        </button>
      </motion.div>
    </Reveal>
  );
}

export function Gates() {
  const [hoverArea, setHoverArea] = useState<number | null>(null);
  return (
    <section style={{ background: CREAM }}>
      <div className={SECTION}>
        <div className="grid md:grid-cols-2 gap-3 md:gap-10 items-end mb-5 md:mb-8">
          <Reveal>
            <Eyebrow>Tested is not verified</Eyebrow>
            <Heading>Testing generates evidence. <span style={{ color: TEAL }}>We judge whether it is enough.</span></Heading>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="text-[14px] md:text-[16px] leading-relaxed text-black/70">
              Lab reports, safety data, clinical studies and manufacturing certificates each tell one part of the story. We read them together against <strong style={{ color: INK }}>20 gates</strong>, grouped into five areas.
            </p>
          </Reveal>
        </div>

        <Reveal><GateRunner hoverArea={hoverArea} setHoverArea={setHoverArea} /></Reveal>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 md:gap-4 items-start">
          {AREAS.map((a, i) => <AreaCard key={a.n} area={a} index={i} hovered={hoverArea === i} onHover={setHoverArea} />)}
        </div>

        <div className="mt-6 md:mt-8 pt-5 md:pt-6 border-t border-black/10 flex flex-wrap items-center justify-between gap-2 md:gap-4">
          <p className="text-[20px] md:text-[26px]" style={{ fontFamily: SERIF, fontWeight: 300, color: INK }}>
            Twenty gates. <span style={{ color: TEAL }}>All must pass.</span>
          </p>
          <Link href="/standard" className="group inline-flex items-center gap-2 text-[14px] font-semibold min-h-[44px]" style={{ color: TEAL }}>
            Read the full standard <Arrow />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── 6. WHAT YOU RECEIVE ─────────────────────────────────────── */

function MiniGapReport({ active }: { active: boolean }) {
  const bars = [1, 1, 0.6, 1, 0.35, 1, 0.8];
  return (
    <div className="flex items-end gap-1.5 h-12 md:h-14">
      {bars.map((b, i) => (
        <motion.div key={i} className="flex-1 h-full rounded-sm" style={{ background: b === 1 ? OK : b > 0.5 ? AMBER : RED, transformOrigin: 'bottom' }} animate={{ scaleY: active ? b : 0.2 }} transition={{ duration: 0.5, delay: i * 0.05, ease: EASE }} initial={false} />
      ))}
    </div>
  );
}

function MiniClaims({ active }: { active: boolean }) {
  const rows = [OK, OK, AMBER];
  return (
    <div className="space-y-2 h-12 md:h-14 flex flex-col justify-center">
      {rows.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <motion.span className="w-3 h-3 rounded-full shrink-0" style={{ background: c }} animate={{ scale: active ? 1 : 0.5 }} transition={{ delay: i * 0.08 }} />
          <motion.span className="h-1.5 rounded bg-black/10" animate={{ width: active ? `${80 - i * 15}%` : '30%' }} transition={{ duration: 0.5, delay: i * 0.08 }} />
        </div>
      ))}
    </div>
  );
}

function MiniRecord({ active }: { active: boolean }) {
  return (
    <div className="h-12 md:h-14 rounded-md border border-black/10 overflow-hidden bg-white">
      <div className="h-3 bg-black/[0.05] flex items-center gap-1 px-1.5">
        {[0, 1, 2].map((i) => <span key={i} className="w-1 h-1 rounded-full bg-black/20" />)}
      </div>
      <div className="p-1.5 flex items-center gap-2">
        <motion.span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: OK }} animate={{ scale: active ? [1, 1.15, 1] : 1 }} transition={{ duration: 0.6 }}>VERIFIED</motion.span>
        <div className="flex-1 space-y-1">
          <span className="block h-1 rounded bg-black/10 w-4/5" />
          <span className="block h-1 rounded bg-black/10 w-3/5" />
        </div>
      </div>
    </div>
  );
}

const DELIVERABLES = [
  { t: 'Evidence gap report', d: 'Every missing document and unmet requirement, gate by gate.', who: 'For founders, R&D and QA', viz: 'gap' },
  { t: 'Claims summary', d: 'A readable view of which claims and tests hold up.', who: 'For marketing and legal', viz: 'claims' },
  { t: 'Product-specific mark', d: 'Issued when all 20 gates pass, with a QR link to its registry status.', who: 'For packaging, website and campaigns', viz: 'seal' },
  { t: 'Public proof record', d: 'What was verified, with suitability and scope notes.', who: 'For shoppers, retail and partners', viz: 'record' },
] as const;

function DeliverableCard({ item, i }: { item: (typeof DELIVERABLES)[number]; i: number }) {
  const [hover, setHover] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const active = hover || inView;
  return (
    <Reveal delay={i * 0.08} className="h-full">
      <motion.div ref={ref} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="h-full rounded-2xl bg-white border p-3.5 md:p-5 flex flex-col hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.25)] transition-shadow" style={{ borderColor: LINE }}>
        <div className="mb-3 md:mb-5 h-14 md:h-16 flex items-center">
          {item.viz === 'gap' && <div className="w-full"><MiniGapReport active={active} /></div>}
          {item.viz === 'claims' && <div className="w-full"><MiniClaims active={active} /></div>}
          {item.viz === 'seal' && <Seal size={56} spin={hover} />}
          {item.viz === 'record' && <div className="w-full"><MiniRecord active={hover} /></div>}
        </div>
        <p className="text-[13.5px] md:text-[16px] font-semibold leading-snug mb-1.5 md:mb-2" style={{ color: INK }}>{item.t}</p>
        <p className="text-[12.5px] md:text-[14px] leading-snug md:leading-relaxed text-black/65 mb-3 md:mb-6">{item.d}</p>
        <p className="mt-auto text-[10.5px] md:text-[11.5px] leading-snug text-black/50 pt-2 md:pt-3 border-t border-black/[0.06]">{item.who}</p>
      </motion.div>
    </Reveal>
  );
}

export function Receive() {
  return (
    <section className="bg-white">
      <div className={SECTION}>
        <Reveal>
          <Eyebrow>What you receive</Eyebrow>
          <Heading className="mb-5 md:mb-8 max-w-[620px]">A proof record, <span style={{ color: TEAL }}>more than a logo.</span></Heading>
        </Reveal>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-4">
          {DELIVERABLES.map((d, i) => <DeliverableCard key={d.t} item={d} i={i} />)}
        </div>
      </div>
    </section>
  );
}

/* ── 7. HOW IT WORKS ─────────────────────────────────────────── */

const STEPS = [
  { t: 'Tell us about your product', d: 'Start with one or two from your portfolio.' },
  { t: 'Share evidence under NDA', d: 'Formulation, testing, manufacturing and claims documents.' },
  { t: 'Expert panel assessment', d: 'Reviewed against all 20 TCCS gates.' },
  { t: 'Decision and public record', d: 'Qualifying products go live in the registry.' },
];

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-120px' });
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!inView || paused || reduce) return;
    const t = setInterval(() => setActive((a) => (a + 1) % STEPS.length), 2600);
    return () => clearInterval(t);
  }, [inView, paused, reduce]);

  return (
    <section className="bg-white">
      <div className="max-w-[1160px] mx-auto px-5 md:px-6 pb-10 md:pb-16">
        <Reveal><Heading className="!text-[24px] md:!text-[34px] mb-4 md:mb-8">How the assessment works</Heading></Reveal>
        <div ref={ref} className="grid md:grid-cols-4 gap-0 md:gap-6" onMouseLeave={() => setPaused(false)}>
          {STEPS.map((s, i) => {
            const on = i === active;
            const reached = i <= active;
            return (
              <button key={s.t} onMouseEnter={() => { setPaused(true); setActive(i); }} onFocus={() => { setPaused(true); setActive(i); }} onClick={() => { setPaused(true); setActive(i); }} className="relative text-left flex md:flex-col gap-3 md:gap-2 py-3 md:py-0 md:pt-5 border-b md:border-b-0 border-black/[0.07]">
                <span aria-hidden className="hidden md:block absolute top-0 inset-x-0 h-[3px] rounded-full bg-black/[0.08] overflow-hidden">
                  <motion.span className="block h-full origin-left" style={{ background: TEAL }} animate={{ scaleX: reached ? 1 : 0 }} transition={{ duration: 0.6, ease: EASE }} />
                </span>
                <motion.span className="text-[22px] md:text-[30px] leading-none w-9 md:w-auto shrink-0" style={{ fontFamily: SERIF, fontWeight: 300 }} animate={{ color: reached ? TEAL : '#A7A5A5' }}>
                  {String(i + 1).padStart(2, '0')}
                </motion.span>
                <span>
                  <motion.span className="block text-[14.5px] md:text-[17px] font-semibold mb-0.5 md:mb-1" animate={{ color: on ? TEAL : INK }}>{s.t}</motion.span>
                  <motion.span className="block text-[13px] md:text-[14.5px] leading-snug md:leading-relaxed text-black/60" animate={{ opacity: on ? 1 : 0.75 }}>{s.d}</motion.span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── 8. PILOT ────────────────────────────────────────────────── */

export function Pilot() {
  return (
    <section id="pilot" className="bg-white pb-10 md:pb-16 scroll-mt-[118px] md:scroll-mt-[140px]">
      <div className="max-w-[1160px] mx-auto px-4 md:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl md:rounded-3xl px-5 md:px-14 py-8 md:py-14" style={{ background: INK }}>
            <motion.div aria-hidden className="absolute -right-24 -top-24 w-[380px] h-[380px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgba(214,255,62,0.18), transparent 65%)' }} animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
            <div className="relative grid md:grid-cols-2 gap-6 md:gap-12 items-center">
              <div>
                <Eyebrow dark>Founding pilot 2027</Eyebrow>
                <h2 className="text-[28px] md:text-[44px] leading-[1.12] text-white mb-3 md:mb-5" style={{ fontFamily: SERIF, fontWeight: 300 }}>
                  Start with one product. <Highlight delay={0.4}>Either way, you gain.</Highlight>
                </h2>
                <p className="text-[14px] md:text-[16px] leading-relaxed text-white/70 max-w-[440px]">
                  A qualifying product earns certification and public proof. Otherwise, you know exactly what to fix.
                </p>
              </div>
              <div>
                {['No certification fee during the pilot', 'No obligation to submit your portfolio'].map((t, i) => (
                  <Reveal key={t} delay={0.2 + i * 0.12}>
                    <p className="flex items-center gap-3 text-[14px] md:text-[16px] text-white mb-2.5 md:mb-3">
                      <span className="w-6 h-6 rounded-full grid place-items-center text-[12px] font-bold shrink-0" style={{ background: 'rgba(214,255,62,0.15)', color: NEON }}>✓</span>
                      {t}
                    </p>
                  </Reveal>
                ))}
                <p className="text-[11.5px] md:text-[12.5px] text-white/50 mb-4 md:mb-6 mt-1">Any external testing and its cost is agreed with you before you begin.</p>
                <PrimaryButton neon full onClick={openForm}>Apply for the founding pilot</PrimaryButton>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ── 9. COMMUNITY ────────────────────────────────────────────── */

const CHAT = [
  { me: false, t: 'Anyone found a lab in Mumbai for stability testing under ₹40k?' },
  { me: true, t: 'We used one in Andheri last quarter. Sharing the contact.' },
  { me: false, t: 'Also worth asking for their accreditation scope first.' },
];

function FounderChat() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? CHAT.length : 0);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!inView || reduce) return;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const step = (i: number) => {
      if (cancelled || i >= CHAT.length) { setTyping(false); return; }
      setTyping(true);
      timers.push(setTimeout(() => {
        if (cancelled) return;
        setTyping(false);
        setShown(i + 1);
        timers.push(setTimeout(() => step(i + 1), 500));
      }, 1100));
    };
    step(0);
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [inView, reduce]);

  const nextIsMe = shown < CHAT.length && CHAT[shown].me;

  return (
    <div ref={ref} className="rounded-2xl bg-white border p-4 md:p-6 flex flex-col gap-2.5 md:gap-3 shadow-[0_18px_50px_-24px_rgba(36,129,121,0.35)] min-h-[230px] md:min-h-[260px]" style={{ borderColor: LINE }}>
      <div className="flex items-center justify-between pb-2 border-b border-black/[0.06]">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full grid place-items-center" style={{ background: MINT, color: TEAL }}><Icon d={ICONS.people} size={15} /></span>
          <span className="text-[13px] font-semibold" style={{ color: INK }}>Founder circle</span>
        </div>
        <span className="text-[11px] text-black/45">Illustrative</span>
      </div>
      <AnimatePresence>
        {CHAT.slice(0, shown).map((m) => (
          <motion.div key={m.t} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 26 }} className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-[13px] md:text-[14px] leading-snug ${m.me ? 'self-end rounded-br-md' : 'self-start rounded-bl-md'}`} style={{ background: m.me ? TEAL : '#F2F1F0', color: m.me ? '#fff' : INK }}>
            {m.t}
          </motion.div>
        ))}
      </AnimatePresence>
      {typing && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`flex gap-1 px-3.5 py-3 rounded-2xl w-fit ${nextIsMe ? 'self-end' : 'self-start'}`} style={{ background: nextIsMe ? 'rgba(36,129,121,0.15)' : '#F2F1F0' }} aria-hidden>
          {[0, 1, 2].map((d) => <motion.span key={d} className="w-1.5 h-1.5 rounded-full" style={{ background: nextIsMe ? TEAL : '#8E8B8B' }} animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: d * 0.12 }} />)}
        </motion.div>
      )}
    </div>
  );
}

export function Community() {
  const topics = ['Packaging and MOQs', 'Testing budgets and claim wording', 'Distribution'];
  return (
    <section id="community" className="scroll-mt-[118px] md:scroll-mt-[140px]" style={{ background: CREAM }}>
      <div className={`${SECTION} grid md:grid-cols-2 gap-6 md:gap-14 items-center`}>
        <Reveal>
          <Eyebrow>Founder community</Eyebrow>
          <Heading className="mb-3 md:mb-4">Build alongside founders who have done it.</Heading>
          <p className="text-[14px] md:text-[16px] leading-relaxed text-black/70 mb-4 md:mb-5">An invite-only group for beauty and personal care founders. Membership is separate from certification.</p>
          <div className="flex flex-wrap gap-2 mb-5 md:mb-6">
            {topics.map((t, i) => (
              <motion.span key={t} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: 0.2 + i * 0.08 }} whileHover={{ y: -2 }} className="text-[12.5px] md:text-[13.5px] px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-white border cursor-default" style={{ borderColor: LINE, color: INK }}>
                {t}
              </motion.span>
            ))}
          </div>
          <PrimaryButton href={WHATSAPP_INVITE}>Request an invite</PrimaryButton>
        </Reveal>
        <Reveal delay={0.1}><FounderChat /></Reveal>
      </div>
    </section>
  );
}

/* ── 10. FOUNDER NETWORK ────────────────────────────────────── */

const CATEGORIES = [
  { k: 'Packaging', note: 'First category', live: true },
  { k: 'Manufacturers', note: 'Later', live: false },
  { k: 'Industry partners', note: 'Later', live: false },
];

export function Network() {
  return (
    <section id="network" className="bg-white scroll-mt-[118px] md:scroll-mt-[140px]">
      <div className={`${SECTION} grid md:grid-cols-2 gap-8 md:gap-14 items-center`}>
        <Reveal>
          <div className="flex flex-wrap items-center gap-2 mb-3 md:mb-4">
            <span className="text-[11px] font-bold tracking-[0.18em] uppercase" style={{ color: TEAL }}>Founder network</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full" style={{ background: '#F4FFCC', color: '#5B6B0F' }}>Coming soon</span>
          </div>
          <Heading className="mb-3 md:mb-4">Vendors founders <span style={{ color: TEAL }}>actually recommend.</span></Heading>
          <p className="text-[14px] md:text-[17px] leading-relaxed text-black/70 mb-5 md:mb-7 max-w-[480px]">
            A directory built from founder recommendations, starting with packaging. No vendors are endorsed yet.
          </p>
          <PrimaryButton href={VENDOR_FORM}>Recommend a vendor</PrimaryButton>
        </Reveal>
        <div className="flex flex-col gap-2.5 md:gap-3">
          {CATEGORIES.map((c, i) => (
            <Reveal key={c.k} delay={0.1 + i * 0.1}>
              <motion.div
                whileHover={c.live ? { x: 6 } : undefined}
                className={`rounded-2xl px-5 md:px-6 py-4 md:py-5 flex items-center justify-between gap-4 ${c.live ? 'border bg-white shadow-[0_18px_50px_-30px_rgba(36,129,121,0.6)]' : 'border border-dashed'}`}
                style={{ borderColor: c.live ? '#A8E4DF' : LINE }}
              >
                <span className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl grid place-items-center shrink-0" style={{ background: c.live ? MINT : '#F4F3F2', color: c.live ? TEAL : '#A7A5A5' }}><Icon d={ICONS.box} size={18} /></span>
                  <span className="text-[15px] md:text-[16px] font-semibold" style={{ color: c.live ? INK : '#8E8B8B' }}>{c.k}</span>
                </span>
                <span className="text-[12px] md:text-[13px] px-2.5 py-1 rounded-full" style={c.live ? { background: MINT, color: TEAL_DARK } : { color: '#8E8B8B' }}>{c.note}</span>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── 11. FAQ ─────────────────────────────────────────────────── */

const FAQS = [
  { q: 'Do we need to repeat our lab tests?', a: 'Usually only some. We request extra testing only where evidence falls short.' },
  { q: 'Does paying guarantee certification?', a: 'No. Brands fund the assessment; the evidence decides the outcome.' },
  { q: 'Is certification per brand or per product?', a: 'Per product, within the scope assessed.' },
  { q: 'We have a regulatory and quality team. What does this add?', a: 'An independent assessment against a published standard, and a public record shoppers can check.' },
  { q: 'Is our formulation made public?', a: 'No. The quantitative formulation stays off the public record.' },
  { q: 'Is the community tied to certification?', a: 'No. Membership and certification are separate.' },
  { q: 'Is TCCS accredited?', a: `${ACCREDITATION_FULL} Certification does not replace regulatory approval or legal compliance obligations.` },
  { q: 'How is this different from a public analysis?', a: `${PUBLIC_REVIEW_DISCLOSURE} Certification, by contrast, assesses the confidential dossier under NDA and reaches an independent decision.` },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section style={{ background: CREAM }}>
      <div className={`${SECTION} grid md:grid-cols-[1fr_2fr] gap-5 md:gap-12`}>
        <Reveal>
          <Eyebrow>Good to know</Eyebrow>
          <Heading className="mb-2 md:mb-4">Questions founders ask us.</Heading>
          <a href="mailto:hello@thecleansheet.in" className="text-[13.5px] underline underline-offset-4" style={{ color: TEAL }}>hello@thecleansheet.in</a>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="rounded-2xl bg-white border px-4 md:px-6" style={{ borderColor: LINE }}>
            {FAQS.map((f, i) => {
              const isOpen = open === i;
              return (
                <div key={f.q} className={i ? 'border-t border-black/[0.07]' : ''}>
                  <button onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen} className="w-full flex items-center justify-between gap-3 md:gap-4 py-4 md:py-5 text-left text-[14px] md:text-[15px] leading-snug font-semibold hover:text-[#248179] transition-colors" style={{ color: isOpen ? TEAL : INK }}>
                    {f.q} <Chevron open={isOpen} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden text-[13.5px] md:text-[14.5px] leading-relaxed text-black/65 pr-6 md:pr-8">
                        <span className="block pb-4 md:pb-5">{f.a}</span>
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Disclaimer() {
  return (
    <section className="bg-white">
      <div className="max-w-[1160px] mx-auto px-5 md:px-6 py-6 md:py-8">
        <p className="text-[11px] md:text-[12px] leading-relaxed text-black/50">
          {ACCREDITATION_FULL} {FRAMEWORK_DISCLOSURE}
        </p>
      </div>
    </section>
  );
}

/* ── scroll progress ─────────────────────────────────────────── */

export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement; setP(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)); };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return <div aria-hidden className="fixed top-0 left-0 h-[3px] z-[60] origin-left" style={{ width: '100%', transform: `scaleX(${p})`, background: TEAL }} />;
}

/* ── brand bar: sticky, jumps to each part of the page ────────── */

const SUBNAV = [
  { l: 'TCCS Certification', id: 'certification' },
  { l: 'Founder Community', id: 'community' },
  { l: 'Founder Network', id: 'network' },
];

export function BrandSubNav() {
  const [active, setActive] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // Scroll-spy: the part of the page under the bar is the one marked.
  useEffect(() => {
    const els = SUBNAV.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen.length) setActive(seen[0].target.id);
        else if (window.scrollY < (els[0]?.offsetTop ?? 0) - 200) setActive(null);
      },
      { rootMargin: '-150px 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // On a phone the row scrolls: keep the marked item in view.
  useEffect(() => {
    const nav = navRef.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (nav && on) nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [active]);

  return (
    <div className="sticky top-16 md:top-[81px] z-40 border-b bg-white/95 backdrop-blur" style={{ borderColor: LINE }}>
      <div className="max-w-[1160px] mx-auto px-5 md:px-6 flex items-center gap-4 md:gap-8">
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="hidden md:block shrink-0 py-3 text-[11px] font-bold tracking-[0.18em] uppercase" style={{ color: active ? INK : TEAL }}>
          For brands
        </a>
        <nav ref={navRef} aria-label="On this page" className="relative -mx-5 px-5 md:mx-0 md:px-0 flex-1 flex gap-5 md:gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SUBNAV.map((n) => {
            const on = active === n.id;
            return (
              <a key={n.id} href={`#${n.id}`} aria-current={on ? 'true' : undefined} className="relative shrink-0 py-3 md:py-4 text-[13px] md:text-[14px] whitespace-nowrap transition-colors hover:text-[#248179]" style={{ color: on ? TEAL : '#4A4A4A', fontWeight: on ? 600 : 400 }}>
                {n.l}
                {on && <motion.span layoutId="brand-subnav" className="absolute left-0 right-0 bottom-[-1px] h-[2px]" style={{ background: TEAL }} />}
              </a>
            );
          })}
          <Link href="/standard" className="shrink-0 py-3 md:py-4 text-[13px] md:text-[14px] whitespace-nowrap text-[#4A4A4A] hover:text-[#248179] transition-colors">The Standard</Link>
        </nav>
        <button type="button" onClick={openForm} className="hidden md:inline-flex shrink-0 items-center rounded-lg px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#1d6b64]" style={{ background: TEAL }}>
          Join the founding pilot
        </button>
      </div>
    </div>
  );
}

/* Opening /for-brands#community (or any part) from another page lands on that
   part once the page is ready, and old #directory links land on #network. */
export function LegacyAnchorRedirect() {
  useEffect(() => {
    const go = (onLoad: boolean) => {
      let id = window.location.hash.slice(1);
      if (id === 'directory') { id = 'network'; window.history.replaceState(null, '', '#network'); }
      else if (!onLoad) return;
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      if (!onLoad) { el.scrollIntoView({ behavior: 'smooth' }); return; }
      // The page above is still settling on first load: aim again twice,
      // unless the reader has started scrolling themselves.
      const aim = () => { if (!touched) el.scrollIntoView({ behavior: 'auto' }); };
      requestAnimationFrame(aim);
      timers.push(setTimeout(aim, 400), setTimeout(aim, 1100));
    };
    let touched = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const stop = () => { touched = true; };
    const opts = { passive: true, once: true } as const;
    window.addEventListener('wheel', stop, opts);
    window.addEventListener('touchstart', stop, opts);
    window.addEventListener('keydown', stop, { once: true });
    go(true);
    const onHash = () => go(false);
    window.addEventListener('hashchange', onHash);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
  }, []);
  return null;
}

export function BrandPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1" style={{ fontFamily: 'var(--font-sans)' }}>
      <ScrollProgress />
      <BrandSubNav />
      {children}
      <Disclaimer />
    </div>
  );
}
