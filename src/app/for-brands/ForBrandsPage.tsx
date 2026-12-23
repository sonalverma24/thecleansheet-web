'use client';

/* ────────────────────────────────────────────────────────────────
   FOR BRANDS · one message: "Clean needs a standard."
   Certification leads; the founder community and the vendor directory follow.

   Certification is a voluntary private scheme that is not yet accredited and no
   badge is issued yet: legal wording comes from Disclosures.tsx, the mark is
   labelled a sample, and every worked example says it is an example.

   Defining "clean" is stated as an ambition. The five dimensions (safety,
   effectiveness, transparency, ethics, sustainability) are not the five gate
   areas: ethics and sustainability are not gates today, and the page says so.

   Anchors used by the header menu and other pages: #certification, #pilot,
   #community, #directory.
──────────────────────────────────────────────────────────────── */

import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Check, ChevronDown, Minus, X } from 'lucide-react';
import { ACCREDITATION_FULL, FRAMEWORK_DISCLOSURE, PUBLIC_REVIEW_DISCLOSURE } from '@/components/standard/Disclosures';
import JoinUs from '@/components/JoinUs';
import { useMedia } from '@/components/home/HomeMotion';
import { PACKAGING_VENDOR_FORM_URL, WHATSAPP_FOUNDER_COMMUNITY_URL } from '@/lib/site-links';
import css from './for-brands.module.css';

const EASE = [0.16, 1, 0.3, 1] as const;
const WRAP = 'mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12';
const SPACE = 'py-16 md:py-28';
const BODY = 'text-[16px] md:text-[18px] leading-[1.6] text-ink-700';

/* framer-motion's own hook reads the setting during hydration, so the server and the first client render disagreed (React error 418)
   for anyone with reduced motion on. This one is false on both, then updates. */
const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

const openForm = () => window.dispatchEvent(new Event('openCertifyForm'));

/* ── shared pieces ───────────────────────────────────────────── */

/* Moves into place but is never hidden, so nothing is blank before scripts run. */
function Rise({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { y: 28 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, margin: '0px 0px -60px 0px' }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function H2({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-display font-light text-[38px] md:text-[clamp(48px,5.2vw,68px)] leading-[1.03] tracking-[-0.03em] [text-wrap:balance] ${className}`}>
      {children}
    </h2>
  );
}

const BTN = 'group inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-lg px-7 text-[15px] font-bold transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600';
const BTN_PRIMARY = `${BTN} bg-teal-600 text-white hover:bg-teal-700`;
const BTN_NEON = `${BTN} bg-yellow-500 text-ink-950 hover:bg-yellow-400 focus-visible:outline-yellow-500`;
const BTN_PLAIN = `${BTN} border border-ink-300 bg-white text-ink-950 hover:border-ink-950`;

function Go() {
  return <ArrowRight size={17} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />;
}

/* ── 1. Hero ─────────────────────────────────────────────────── */

function Hero() {
  return (
    <section className="overflow-x-clip bg-white">
      <div className={`${WRAP} grid items-center gap-10 pb-12 pt-8 md:grid-cols-[1.08fr_1fr] md:gap-12 md:pb-16 md:pt-10`}>
        <div>
          <h1 className="font-display font-light text-[clamp(58px,17vw,96px)] md:whitespace-nowrap md:text-[clamp(52px,7.1vw,102px)] leading-[0.94] tracking-[-0.045em] text-ink-950">
            <span className={css.line}><span>Clean needs</span></span>{' '}
            <span className={css.line}><span className="text-teal-600">a standard.</span></span>
          </h1>
          <p className={`${BODY} mt-6 max-w-[500px]`}>
            Anyone can call a product clean. Our independent certification lets you prove what you say, by checking your formula, tests, batch records and claims against one published standard.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
            <button type="button" onClick={openForm} className={BTN_PRIMARY}>Apply for the 2027 pilot <Go /></button>
            <a href="#check" className={BTN_PLAIN}>See if you&apos;re ready</a>
          </div>
          <p className="mt-4 text-[14px] text-ink-700">No certification fee during the pilot. Start with one product.</p>
        </div>

        {/* On desktop the photo runs off the right edge of the screen. */}
        <div className="relative md:w-[calc(100%+max(4rem,(100vw-1104px)/2+2rem))]">
          <div className={`${css.photo} relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-cream-200 md:aspect-auto md:h-[clamp(520px,76vh,760px)]`}>
            <Image src="/images/creatives/dropper-drop.jpg" alt="A drop of serum falling from a glass dropper" fill priority sizes="(min-width: 768px) 56vw, 92vw" className="object-cover object-left" />
          </div>
          <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-ink-950 p-5 text-white md:inset-x-auto md:-left-6 md:bottom-8 md:w-[252px]">
            <p className="text-[13px] text-white/75">On the pack</p>
            <p className="font-display font-light text-[23px] leading-tight">“Visible results <span className="whitespace-nowrap">in 7 days”</span></p>
            <p className="mt-3 border-t border-white/20 pt-3 text-[13px] text-white/75">In the study</p>
            <p className="flex gap-1.5 text-[15px] font-bold leading-snug text-coral-300"><X size={17} aria-hidden className="mt-0.5 shrink-0" /> First measured at week 4</p>
            <p className="mt-3 text-[12px] text-white/75">Example only, not a real product.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 2. Figures ──────────────────────────────────────────────── */

type Counts = { products: number; brands: number } | null;

function Figures({ counts }: { counts: Counts }) {
  const figures = [
    { n: '20', l: 'gates, and every one must pass' },
    { n: '5', l: 'areas, from formula to final claim' },
    ...(counts ? [
      { n: String(counts.products), l: 'products analysed from public information' },
      { n: String(counts.brands), l: 'brands covered by those analyses' },
    ] : []),
  ];
  return (
    <section aria-label="The Clean Sheet in numbers" className="bg-white pb-16 md:pb-24">
      <div className={WRAP}>
        <dl className={`grid grid-cols-2 border-y border-ink-200 ${counts ? 'md:grid-cols-4' : ''}`}>
          {figures.map((f, i) => (
            <div key={f.l} className={`flex flex-col-reverse justify-end py-6 pr-4 md:py-8 ${i % 2 ? 'border-l border-ink-200 pl-5' : ''} ${i > 1 ? 'border-t border-ink-200 md:border-t-0' : ''} ${i === 2 ? 'md:border-l md:pl-5' : ''}`}>
              <dt className="mt-1 text-[14px] leading-snug text-ink-700">{f.l}</dt>
              <dd className="font-display font-light text-[46px] md:text-[60px] leading-none tracking-[-0.02em] text-ink-950">{f.n}</dd>
            </div>
          ))}
        </dl>
        {counts && <p className="mt-3 text-[13px] text-ink-700">A public analysis is not certification. No product is certified yet.</p>}
      </div>
    </section>
  );
}

/* ── Clean according to whom? ────────────────────────────────── */

const CLEANS = [
  { says: 'Sulphate free', leaves: 'One group of ingredients is out. What about the rest of the formula?' },
  { says: 'Vegan', leaves: 'Nothing comes from animals. Is it safe, and does it work?' },
  { says: 'Naturally derived', leaves: 'You know where it came from. Is it properly preserved?' },
  { says: 'Free from 1,800 ingredients', leaves: 'You know what was left out. What proof is there for what went in?' },
];

const AMBITION = 'Our ambition is a definition that covers safety, effectiveness, transparency, ethics and sustainability. We are starting with what evidence can settle today: the 20 gates on this page. Ethics and sustainability are not part of certification yet.';

/* The word stays blurred while every brand means something different by it, and comes
   into focus once it can be checked. Ordinary scrolling moves it on (nothing is hijacked).
   The full text is in the list for screen readers, and shown plainly for reduced motion. */
function WhoseClean() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const beats = CLEANS.length + 1;
  useMotionValueEvent(scrollYProgress, 'change', (v) => setBeat(Math.min(beats - 1, Math.max(0, Math.floor(v * beats)))));
  const clear = beat === beats - 1;
  const now = CLEANS[Math.min(beat, CLEANS.length - 1)];

  const list = (
    <dl>
      {CLEANS.map((c) => (
        <div key={c.says} className="border-t border-ink-200 py-5">
          <dt className="font-display font-light text-[28px] leading-tight">“{c.says}”</dt>
          <dd className="mt-1 text-[16px] text-ink-700">{c.leaves}</dd>
        </div>
      ))}
    </dl>
  );

  if (reduce) {
    return (
      <section className="bg-white pb-16 md:pb-28">
        <div className={WRAP}>
          <H2 className="mb-10">Clean, according to whom?</H2>
          {list}
          <p className="mt-10 font-display font-light text-[32px] leading-tight text-teal-600">We want clean to be something you can check.</p>
          <p className="mt-4 max-w-[620px] text-[16px] leading-[1.6] text-ink-700">{AMBITION}</p>
        </div>
      </section>
    );
  }

  return (
    <section ref={ref} className="relative h-[380vh]">
      <div className="sr-only">
        <h2>Clean, according to whom?</h2>
        {list}
        <p>We want clean to be something you can check. {AMBITION}</p>
      </div>
      <div aria-hidden className={`sticky top-0 flex h-dvh flex-col overflow-hidden transition-colors duration-700 ${clear ? 'bg-teal-900 text-white' : 'bg-cream-200 text-ink-950'}`}>
        <div className={`${WRAP} flex flex-1 flex-col justify-between pb-24 pt-28 md:pb-14 md:pt-32`}>
          <div className="flex items-start justify-between gap-6">
            <p className="font-display font-light text-[26px] md:text-[36px] leading-[1.1] tracking-[-0.02em]">Clean, according to whom?</p>
            <div className="mt-3 flex gap-1.5">
              {Array.from({ length: beats }, (_, i) => <span key={i} className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ${i === beat ? 'w-7' : 'w-1.5'} ${clear ? (i === beat ? 'bg-yellow-500' : 'bg-white/35') : (i === beat ? 'bg-ink-950' : 'bg-ink-400')}`} />)}
            </div>
          </div>

          <div className="relative -ml-[0.04em] select-none font-display font-light text-[clamp(130px,37vw,500px)] leading-[0.82] tracking-[-0.045em]">
            <span className={`block blur-[0.032em] transition-opacity duration-700 ${clear ? 'opacity-0' : 'opacity-70'}`}>clean</span>
            <span className={`absolute inset-0 text-yellow-500 transition-opacity duration-700 ${clear ? 'opacity-100' : 'opacity-0'}`}>clean</span>
          </div>

          <div className="min-h-[190px] md:min-h-[120px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={beat}
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -18, transition: { duration: 0.14 } }}
                transition={{ duration: 0.4, ease: EASE }}
                className="grid gap-x-12 gap-y-3 md:grid-cols-[1.1fr_1fr] md:items-start"
              >
                <p className="font-display font-light text-[31px] md:text-[clamp(36px,4vw,52px)] leading-[1.05] tracking-[-0.025em]">
                  {clear ? 'Something you can check.' : `“${now.says}”`}
                </p>
                <p className={clear ? 'text-[15px] leading-[1.55] text-white/85' : 'text-[17px] md:text-[20px] leading-[1.4] text-ink-800'}>
                  {clear ? AMBITION : now.leaves}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 3. One claim, checked ───────────────────────────────────── */

type Verdict = 'yes' | 'more' | 'no';
type State = { claim: string; found: string; verdict: Verdict };
const ROWS: { id: string; first: State; fixed: State }[] = [
  {
    id: 'days',
    first: { claim: 'Visible results in 7 days', found: 'The study first measured skin at week 4.', verdict: 'no' },
    fixed: { claim: 'Visible results in 4 weeks', found: 'Claim reworded to match the study.', verdict: 'yes' },
  },
  {
    id: 'sensitive',
    first: { claim: 'Suitable for sensitive skin', found: 'Nobody on the test panel reported sensitive skin.', verdict: 'more' },
    fixed: { claim: 'Suitable for sensitive skin', found: 'Tested again, on people with sensitive skin.', verdict: 'yes' },
  },
  {
    id: 'niacinamide',
    first: { claim: '10% niacinamide', found: 'Lab certificates from three batches match the pack.', verdict: 'yes' },
    fixed: { claim: '10% niacinamide', found: 'Lab certificates from three batches match the pack.', verdict: 'yes' },
  },
  {
    id: 'derm',
    first: { claim: 'Dermatologist tested', found: 'The report covers the finished product, as sold.', verdict: 'yes' },
    fixed: { claim: 'Dermatologist tested', found: 'The report covers the finished product, as sold.', verdict: 'yes' },
  },
];
const VERDICT = {
  yes: { label: 'Supported', cls: 'bg-teal-50 text-teal-700', Icon: Check },
  more: { label: 'Needs more', cls: 'bg-gold-100 text-[#74540A]', Icon: Minus },
  no: { label: 'Not supported', cls: 'bg-coral-50 text-coral-800', Icon: X },
} as const;

function ClaimCheck() {
  const [stage, setStage] = useState<'first' | 'fixed'>('first');
  const reduce = useReducedMotion();
  const supported = ROWS.filter((r) => r[stage].verdict === 'yes').length;
  return (
    <section id="certification" className={`scroll-mt-20 bg-cream-100 ${SPACE}`}>
      <div className={WRAP}>
        <div className="grid gap-5 md:grid-cols-[1.25fr_1fr] md:items-end md:gap-14">
          <H2>The pack said 7 days. <span className="text-teal-600">The study said 4 weeks.</span></H2>
          <p className={BODY}>
            The test was real. So was the product. The claim just went further than the evidence. That gap is what we look for, before a customer or a regulator finds it.
          </p>
        </div>

        <Rise className="mt-10 overflow-hidden rounded-[24px] bg-white md:mt-14">
          <div className="flex flex-col gap-4 border-b border-ink-200 p-5 sm:flex-row sm:items-center sm:justify-between md:px-8 md:py-6">
            <div>
              <h3 className="text-[18px] font-bold text-ink-950">Niacinamide serum, example check</h3>
              <p aria-live="polite" className="text-[14px] text-ink-700">{supported} of {ROWS.length} claims supported</p>
            </div>
            <div role="group" aria-label="Show the claims" className="grid grid-cols-2 rounded-lg bg-ink-100 p-1">
              {([['first', 'First check'], ['fixed', 'After fixes']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={stage === k} onClick={() => setStage(k)} className={`relative min-h-[44px] rounded-md px-5 text-[14px] font-bold transition-colors ${stage === k ? 'text-white' : 'text-ink-800 hover:text-ink-950'}`}>
                  {stage === k && <motion.span layoutId="claim-stage" className="absolute inset-0 rounded-md bg-teal-600" transition={{ duration: reduce ? 0 : 0.25, ease: EASE }} />}
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          </div>
          <ul>
            {ROWS.map((r) => {
              const s = r[stage];
              const v = VERDICT[s.verdict];
              return (
                <li key={r.id} className="border-b border-ink-200 last:border-b-0">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={s.found}
                      initial={reduce ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE }}
                      className="grid gap-x-8 gap-y-1.5 px-5 py-5 md:grid-cols-[1fr_1.25fr_150px] md:items-center md:px-8 md:py-6"
                    >
                      <p className="font-display font-light text-[21px] md:text-[23px] leading-tight text-ink-950">“{s.claim}”</p>
                      <p className="text-[15px] leading-snug text-ink-700">{s.found}</p>
                      <p className={`mt-1.5 inline-flex w-fit items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-bold md:mt-0 md:justify-self-end ${v.cls}`}>
                        <v.Icon size={15} aria-hidden /> {v.label}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </Rise>
        <p className="mt-4 text-[13px] text-ink-700">Demonstration only. Not an actual assessment or certification decision.</p>
      </div>
    </section>
  );
}

/* ── 4. Readiness check ──────────────────────────────────────── */

const EVIDENCE = [
  { id: 'formula', t: 'The full formula, with percentages', s: 'the full formula' },
  { id: 'safety', t: 'A safety assessment of the finished product', s: 'a safety assessment' },
  { id: 'stability', t: 'Stability and preservative test reports', s: 'stability and preservative reports' },
  { id: 'batches', t: 'Records from three batches in a row', s: 'three batch records' },
  { id: 'claims', t: 'Proof for every claim on the pack', s: 'proof for every claim' },
];

function Readiness() {
  const [have, setHave] = useState<string[]>([]);
  const missing = EVIDENCE.filter((e) => !have.includes(e.id));
  const n = have.length;
  const list = missing.map((m) => m.s);
  const missingText = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  const result = n === 0
    ? { h: 'Tick what you have.', p: 'Nothing ready yet? You can still apply. We will tell you what to gather first.' }
    : n === EVIDENCE.length
      ? { h: 'You have the full set.', p: 'You are ready to apply. The panel then judges whether the evidence is strong enough.' }
      : { h: `${n} of ${EVIDENCE.length} ready.`, p: `Still to find: ${missingText}. You can apply now and close these with us.` };

  return (
    <section id="check" className={`scroll-mt-20 bg-white ${SPACE}`}>
      <div className={`${WRAP} grid gap-10 md:grid-cols-[1fr_1.1fr] md:gap-16`}>
        <div className="flex flex-col">
          <H2>What could you send us today?</H2>
          <p className={`${BODY} mt-5 max-w-[440px]`}>Five things we ask for. Most brands have some of them, spread across a lab, a manufacturer and an inbox.</p>
          <div aria-live="polite" className="mt-8 rounded-[20px] bg-teal-50 p-6 md:mt-10 md:p-8">
            <div aria-hidden className="mb-5 grid grid-cols-5 gap-1.5">
              {EVIDENCE.map((e, i) => <span key={e.id} className={`h-1.5 rounded-full transition-colors duration-200 ${i < n ? 'bg-teal-600' : 'bg-teal-200'}`} />)}
            </div>
            <p className="font-display font-light text-[28px] leading-tight text-ink-950">{result.h}</p>
            <p className="mt-2 text-[15px] leading-[1.55] text-ink-800 md:min-h-[72px]">{result.p}</p>
            <button type="button" onClick={openForm} className={`${BTN_PRIMARY} mt-5 w-full sm:w-auto`}>Apply with one product <Go /></button>
            <p className="mt-5 border-t border-teal-600/20 pt-4 text-[15px] leading-[1.55] text-ink-800">
              Want a fuller answer? <Link href="/for-brands/readiness" className="font-bold text-teal-700 underline underline-offset-4">Get your Claim Readiness Score</Link>. 15 questions, about 4 minutes.
            </p>
          </div>
        </div>
        <fieldset className="min-w-0">
          <legend className="sr-only">Evidence you already have</legend>
          <div className="border-t border-ink-200">
            {EVIDENCE.map((e) => {
              const on = have.includes(e.id);
              return (
                <label key={e.id} className="group flex min-h-[76px] cursor-pointer items-center gap-4 border-b border-ink-200 py-4 md:min-h-[92px]">
                  <input type="checkbox" checked={on} onChange={() => setHave((h) => (on ? h.filter((x) => x !== e.id) : [...h, e.id]))} className="peer sr-only" />
                  <span aria-hidden className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-teal-600 ${on ? 'border-teal-600 bg-teal-600 text-white' : 'border-ink-500 bg-white text-transparent group-hover:border-teal-600'}`}><Check size={19} strokeWidth={3} /></span>
                  <span className="text-[17px] md:text-[20px] leading-snug text-ink-950">{e.t}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>
    </section>
  );
}

/* ── 5. Twenty gates ─────────────────────────────────────────── */

const AREAS = [
  { name: 'Is it legal to sell as described?', gates: ['Product and market classification', 'Formula and ingredient legality'] },
  { name: 'Is the finished product safe?', gates: ['Finished-product safety assessment', 'Impurity and contaminant control', 'Microbiological quality', 'Preservation effectiveness', 'Local tolerance strategy', 'Population and exposure overlay', 'Nanomaterial and particle assessment'] },
  { name: 'Is every batch made the same way?', gates: ['Cosmetic GMP', 'Batch identity and release', 'Stability programme', 'Packaging compatibility', 'Label and consumer information', 'Supplier and change control'] },
  { name: 'Does each claim match its proof?', gates: ['Claim-to-evidence matrix', 'Digital and physical label parity'] },
  { name: 'Can the evidence itself be trusted?', gates: ['Post-market surveillance', 'Evidence provenance and lab competence', 'Certification decision and surveillance'] },
];

function Gates() {
  const reduce = useReducedMotion();
  const photo = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: photo, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);
  return (
    <section className={`bg-white ${SPACE} !pt-0`}>
      <div ref={photo} className="relative aspect-[4/3] overflow-hidden bg-cream-200 md:aspect-[21/9]">
        <motion.div className="absolute inset-0" style={reduce ? undefined : { y, scale: 1.16 }}>
          <Image src="/images/creatives/texture-smears.jpg" alt="Cream, gel and serum textures side by side" fill sizes="100vw" className="object-cover" />
        </motion.div>
      </div>
      <div className={WRAP}>
        <div className="mt-12 grid gap-8 md:mt-20 md:grid-cols-[1fr_1.35fr] md:gap-16">
          <div>
            <H2>Five questions. Twenty gates.</H2>
            <p className={`${BODY} mt-5`}>A strong result in one place never makes up for a gap in another. All twenty must pass.</p>
            <Link href="/standard" className="group mt-6 inline-flex min-h-[44px] items-center gap-2 text-[16px] font-bold text-teal-700 underline underline-offset-[6px]">Read the full standard <Go /></Link>
          </div>
          <div className="border-t border-ink-200">
            {AREAS.map((a) => (
              <details key={a.name} className="group/d border-b border-ink-200">
                <summary className="flex min-h-[76px] cursor-pointer list-none items-center justify-between gap-4 py-4 hover:text-teal-700 [&::-webkit-details-marker]:hidden">
                  <span className="font-display font-light text-[22px] md:text-[26px] leading-tight">{a.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[14px] text-ink-700">{a.gates.length} gates <ChevronDown size={18} aria-hidden className="transition-transform duration-200 group-open/d:rotate-180" /></span>
                </summary>
                <ul className="grid gap-x-8 gap-y-2.5 pb-6 sm:grid-cols-2">
                  {a.gates.map((g) => <li key={g} className="flex gap-2.5 text-[15px] leading-snug text-ink-800"><Check size={17} aria-hidden className="mt-0.5 shrink-0 text-teal-600" />{g}</li>)}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── 6. Why not just a lab report ────────────────────────────── */

const COMPARE = [
  { q: 'Your own word', a: 'Tells shoppers what you believe about your product.' },
  { q: 'A lab report', a: 'Tells you how one sample did in one test.' },
  { q: 'The Clean Sheet', a: 'Tells everyone whether all of it, read together, supports what you say.', us: true },
];

function Compare() {
  return (
    <section className={`bg-teal-900 text-white ${SPACE}`}>
      <div className={WRAP}>
        <H2 className="max-w-[820px] !text-white">A lab tests a sample. We check the whole story.</H2>
        <div className="mt-10 grid md:mt-16 md:grid-cols-3">
          {COMPARE.map((c) => (
            <div key={c.q} className={`p-6 md:p-8 ${c.us ? 'rounded-[20px] bg-yellow-500 text-ink-950' : 'border-t border-white/25'}`}>
              <h3 className={`text-[18px] font-bold ${c.us ? '' : '!text-white'}`}>{c.q}</h3>
              <p className="mt-3 font-display font-light text-[23px] md:text-[27px] leading-[1.22]">{c.a}</p>
            </div>
          ))}
        </div>
        <ul className="mt-10 grid gap-5 text-[15px] leading-[1.55] text-white/85 md:mt-14 md:grid-cols-3 md:gap-8">
          <li><strong className="block text-white">You fund the assessment, never the verdict.</strong> The outcome rests on evidence alone.</li>
          <li><strong className="block text-white">Specialists decide.</strong> Formulation, toxicology, quality and claims.</li>
          <li><strong className="block text-white">It can be taken away.</strong> Certification holds only while the evidence does.</li>
        </ul>
      </div>
    </section>
  );
}

/* ── 7. Pilot offer ──────────────────────────────────────────── */

const GET = [
  { t: 'Evidence gap report', d: 'What is missing, gate by gate, so your team knows what to fix.', when: 'Every product' },
  { t: 'Claims summary', d: 'Which claims hold up, in words marketing and legal can both use.', when: 'Every product' },
  { t: 'Public proof record', d: 'What was checked and what it covers, for shoppers and retailers.', when: 'If all 20 pass' },
  { t: 'Product-specific mark', d: 'For pack, site and ads, with a QR link to its live status.', when: 'If all 20 pass' },
];
const STEPS = ['Tell us about one product', 'Share your evidence under NDA', 'The panel checks all 20 gates', 'You get the decision, and the reasons'];

function Pilot() {
  return (
    <section id="pilot" className={`scroll-mt-20 bg-cream-100 ${SPACE}`}>
      <div className={WRAP}>
        <div className="grid items-center gap-10 md:grid-cols-[1.4fr_1fr] md:gap-16">
          <div>
            <H2>Pass, and you can show it. <span className="text-teal-600">Fall short, and you know what to fix.</span></H2>
            <p className={`${BODY} mt-5 max-w-[540px]`}>The founding pilot takes one product through the whole assessment. You leave with something useful either way.</p>
          </div>
          <Rise className="mx-auto w-full max-w-[250px] text-center md:max-w-[290px]">
            <Image src="/images/certified-badge.png" alt="Sample of The Clean Sheet Certified mark" width={580} height={580} sizes="290px" className="h-auto w-full" />
            <p className="mt-3 text-[13px] text-ink-700">Sample mark. None has been issued yet.</p>
          </Rise>
        </div>

        <div className="mt-12 grid gap-4 md:mt-16 md:grid-cols-[1.5fr_1fr]">
          <div className="rounded-[24px] bg-white p-6 md:p-10">
            <h3 className="text-[20px] font-bold text-ink-950">What you receive</h3>
            <ul className="mt-4">
              {GET.map((g) => (
                <li key={g.t} className="grid gap-x-6 gap-y-1 border-t border-ink-200 py-5 sm:grid-cols-[1fr_auto]">
                  <p className="font-display font-light text-[23px] leading-tight text-ink-950">{g.t}</p>
                  <p className="text-[13px] font-bold text-teal-700 sm:text-right">{g.when}</p>
                  <p className="text-[15px] leading-snug text-ink-700 sm:col-span-2">{g.d}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col rounded-[24px] bg-ink-950 p-6 text-white md:p-10">
            <h3 className="text-[20px] font-bold !text-white">Founding pilot 2027</h3>
            <p className="mt-5 font-display font-light text-[42px] md:text-[50px] leading-[1.02] tracking-[-0.02em] text-yellow-500">No certification fee.</p>
            <ul className="mt-7 space-y-3.5 text-[16px] leading-snug">
              {['One product, no need to commit your range', 'Your formula percentages stay private', 'Any outside testing and its cost agreed with you first'].map((t) => (
                <li key={t} className="flex gap-3"><Check size={19} aria-hidden className="mt-0.5 shrink-0 text-yellow-500" />{t}</li>
              ))}
            </ul>
            <div className="mt-8 md:mt-auto md:pt-8">
              <button type="button" onClick={openForm} className={`${BTN_NEON} w-full`}>Apply for the pilot <Go /></button>
              <p className="mt-3 text-[13px] text-white/75">Opens the application form on this page.</p>
            </div>
          </div>
        </div>

        <h3 className="mt-14 text-[20px] font-bold text-ink-950 md:mt-20">How it works</h3>
        <ol className="mt-5 grid gap-x-8 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-baseline gap-4 border-t border-ink-400 py-4 md:block md:py-5">
              <span className="font-display font-light text-[28px] text-teal-600">{i + 1}</span>
              <p className="text-[17px] leading-snug text-ink-950 md:mt-2">{s}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── 8. Community and directory ──────────────────────────────── */

function Together() {
  return (
    <section className={`bg-white ${SPACE}`}>
      <div className={WRAP}>
        <H2 className="max-w-[760px]">Not ready to certify? Start with the people.</H2>
        <div className="mt-10 grid gap-10 md:mt-14 md:grid-cols-2 md:gap-8">
          <article id="community" className="flex scroll-mt-28 flex-col">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-cream-200">
              <Image src="/images/creatives/hands-dark.jpg" alt="Two hands, one smoothing cream onto the other" fill sizes="(min-width: 768px) 540px, 92vw" className="object-cover" />
            </div>
            <h3 className="mt-6 font-display font-light text-[28px] md:text-[34px] leading-tight text-ink-950">Founder community</h3>
            <p className="mb-6 mt-2 text-[16px] leading-[1.6] text-ink-700">A WhatsApp group where beauty founders swap notes on labs, minimum orders, claim wording and distribution. Separate from certification.</p>
            <a href={WHATSAPP_FOUNDER_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className={`${BTN_PLAIN} mt-auto self-start`}>Request an invite on WhatsApp <Go /></a>
          </article>
          <article id="directory" className="flex scroll-mt-28 flex-col">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-cream-200">
              <Image src="/images/creatives/hero-flatlay.jpg" alt="Unbranded tubes, a jar and a dropper bottle on white fabric" fill sizes="(min-width: 768px) 540px, 92vw" className="object-cover" />
            </div>
            <h3 className="mt-6 font-display font-light text-[28px] md:text-[34px] leading-tight text-ink-950">Packaging directory <span className="whitespace-nowrap font-sans text-[14px] font-bold text-teal-700">Coming soon</span></h3>
            <p className="mb-6 mt-2 text-[16px] leading-[1.6] text-ink-700">Vendors recommended by founders who have used them. No vendors are endorsed yet. Know a good one? Add them.</p>
            <a href={PACKAGING_VENDOR_FORM_URL} target="_blank" rel="noopener noreferrer" className={`${BTN_PLAIN} mt-auto self-start`}>Recommend a vendor <Go /></a>
          </article>
        </div>
      </div>
    </section>
  );
}

/* ── 9. Questions, close, legal ──────────────────────────────── */

const FAQS = [
  { q: 'Do we need to repeat our lab tests?', a: 'Usually only some. We request extra testing only where evidence falls short.' },
  { q: 'Does paying guarantee certification?', a: 'No. Brands fund the assessment; the evidence decides the outcome.' },
  { q: 'Is it per brand or per product?', a: 'Per product, within the scope assessed.' },
  { q: 'Is our formulation made public?', a: 'No. The quantitative formulation stays off the public record.' },
  { q: 'We have a regulatory team. What does this add?', a: 'An independent assessment against a published standard, and a public record shoppers can check.' },
  { q: 'Is the certification accredited?', a: `${ACCREDITATION_FULL} Certification does not replace regulatory approval or legal compliance obligations.` },
  { q: 'How is this different from a public analysis?', a: `${PUBLIC_REVIEW_DISCLOSURE} Certification, by contrast, assesses the confidential dossier under NDA and reaches an independent decision.` },
];

function Questions() {
  return (
    <section className={`bg-white ${SPACE}`}>
      <div className={`${WRAP} grid gap-8 md:grid-cols-[1fr_1.7fr] md:gap-16`}>
        <div>
          <H2>Before you apply</H2>
          <p className="mt-4 text-[16px] text-ink-700">Something else? <a href="mailto:hello@thecleansheet.in" className="font-bold text-teal-700 underline underline-offset-4">hello@thecleansheet.in</a></p>
        </div>
        <div className="border-t border-ink-200">
          {FAQS.map((f) => (
            <details key={f.q} className="group/d border-b border-ink-200">
              <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-bold leading-snug text-ink-950 hover:text-teal-700 [&::-webkit-details-marker]:hidden">
                {f.q}<ChevronDown size={19} aria-hidden className="shrink-0 transition-transform duration-200 group-open/d:rotate-180" />
              </summary>
              <p className="max-w-[640px] pb-6 text-[16px] leading-[1.6] text-ink-700">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Close() {
  return (
    <section className="bg-teal-600 text-white">
      <div className={`${WRAP} py-16 md:py-28`}>
        <h2 className="font-display font-light text-[clamp(46px,9vw,124px)] leading-[0.96] tracking-[-0.045em] !text-white">Anyone can say it. <span className="block text-yellow-500">You can prove it.</span></h2>
        <button type="button" onClick={openForm} className={`${BTN_NEON} mt-10 w-full sm:w-auto md:mt-14`}>Apply for the 2027 pilot <Go /></button>
      </div>
    </section>
  );
}

export default function ForBrandsPage({ counts }: { counts: Counts }) {
  return (
    <div className={`${css.page} font-sans text-ink-950`}>
      <Hero />
      <Figures counts={counts} />
      <WhoseClean />
      <ClaimCheck />
      <Readiness />
      <Gates />
      <Compare />
      <Pilot />
      <Together />
      <JoinUs side="brand" />
      <Questions />
      <Close />
      <p className={`${WRAP} py-8 text-[13px] leading-relaxed text-ink-700`}>{ACCREDITATION_FULL} {FRAMEWORK_DISCLOSURE}</p>
    </div>
  );
}
