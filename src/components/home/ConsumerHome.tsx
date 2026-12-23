import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { T } from "@/components/site-copy/SiteCopy";
import { Reveal } from "@/components/motion/Motion";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { WHATSAPP_COMMUNITY_URL } from "@/lib/site-links";
import type { ShelfCard } from "@/lib/home-shelf";
import { fmt, type SiteStats } from "@/lib/site-stats";
import JoinUs from "@/components/JoinUs";
import CheckLink, { SEARCH_ID } from "./CheckLink";
import { ClaimCard } from "./ClaimInteractive";
import HeroMagnifier from "./HeroMagnifier";
import HeroSearch from "./HeroSearch";
import PackDecoder from "./PackDecoder";
import PickUp from "./PickUp";
import Shelf from "./Shelf";
import ShelfScoreBand from "./ShelfScoreBand";
import css from "./consumer.module.css";

/* The home page, for people who buy skincare. One message: before you buy, see the proof.
   Nothing here is for brands: they have their own side (/for-brands), one tap away in the strip at the top.

   Honesty rules kept from the earlier page: the worked claim is a labelled sample, ratings are
   real stored analyses, and nothing here says "certified". The rating colour key stays off this
   page (owner decision, see RatingKey.tsx). The community section invents no members or replies. */

const WRAP = "mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12";
const BODY = "text-[17px] md:text-[18px] leading-[1.6] text-ink-700";
const LINK = "group inline-flex min-h-[44px] items-center gap-2 text-[16px] font-bold underline underline-offset-[6px] decoration-1 hover:decoration-2";

function H2({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-display text-[40px] font-light leading-[1.03] tracking-[-0.03em] [text-wrap:balance] md:text-[clamp(48px,5.4vw,72px)] ${className}`}>
      {children}
    </h2>
  );
}

const Go = () => <ArrowRight size={17} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />;

function Hero({ popular, stats, example }: { popular: { label: string; href: string }[]; stats: SiteStats; example?: ShelfCard }) {
  return (
    <section className="overflow-x-clip bg-white">
      <div className={`${WRAP} grid items-center gap-10 pb-14 pt-8 lg:grid-cols-[1.12fr_1fr] lg:gap-12 lg:pb-24 lg:pt-12`}>
        <div>
          <h1 className="font-display text-[clamp(50px,14.4vw,92px)] font-light leading-[0.95] tracking-[-0.045em] text-ink-950 lg:whitespace-nowrap lg:text-[clamp(60px,6.4vw,94px)]">
            <span className={css.line}><span><T k="home.hero.title1">Before you buy,</T></span></span>{" "}
            <span className={css.line}><span className="text-teal-600"><T k="home.hero.title2">see the proof.</T></span></span>
          </h1>
          <p className={`${BODY} mt-6 max-w-[480px]`}>
            <T k="consumer.hero.lead">Type any skincare product. We put each claim on the pack next to the evidence for it, in plain words. It’s free.</T>
          </p>
          <div id={SEARCH_ID} className="relative z-20 mt-7 scroll-mt-28">
            <HeroSearch />
            {/* The smallest first step, for someone with no product in mind: one tap, no typing, no sign-in. */}
            {popular.length === 0 && example && (
              <Link href={example.href} className="group mt-3 flex min-h-[44px] max-w-[540px] flex-wrap items-center gap-x-2 py-2 text-[16px] leading-[1.4] text-ink-700">
                Nothing in mind? <span className="font-bold text-teal-700 underline decoration-1 underline-offset-4 group-hover:decoration-2">See a finished analysis</span> <Go />
              </Link>
            )}
            {popular.length > 0 && (
              <p className="mt-4 flex flex-wrap items-center gap-x-5 text-[15px] text-ink-700">
                {popular.map((p) => <Link key={p.href} href={p.href} className="inline-flex min-h-[44px] items-center font-bold text-teal-700 underline underline-offset-4">{p.label}</Link>)}
              </p>
            )}
          </div>
          <p className="mt-5 max-w-[520px] text-[15px] leading-[1.55] text-ink-700">
            {fmt(stats.products)} products, {fmt(stats.brands)} brands and {fmt(stats.ingredients)} ingredients so far. An analysis uses public evidence. It is not a certification.
          </p>
        </div>
        {/* On a wide screen the photo reaches out past the column, stopping short of the edge so its checklist stays whole. */}
        <div className="lg:w-[calc(100%+min(10rem,max(3rem,(100vw-1104px)/2)-1.75rem))]">
          <HeroMagnifier />
        </div>
      </div>
    </section>
  );
}

function Pack() {
  return (
    <section className="bg-cream-200">
      <div className={`${WRAP} py-16 md:py-28`}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          {/* The heading stays put and steps back in size, so the phrases on the pack are the loudest thing here. */}
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className="font-display text-[34px] font-light leading-[1.08] tracking-[-0.025em] [text-wrap:balance] md:text-[44px]"><T k="consumer.pack.title">Five things a pack says, and what to ask.</T></h2>
            <p className={`${BODY} mt-5 max-w-[440px]`}><T k="consumer.pack.lead">If you’ve ever stood in a shop unsure what to believe, it isn’t you. These phrases sound like proof, and they rarely say what was tested.</T></p>
            <Link href="/standard/claims" className={`${LINK} mt-5 text-teal-700`}>What each claim should prove <Go /></Link>
          </div>
          <PackDecoder />
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Type the product", note: "Or paste its link from any shop." },
  { title: "Read it claim by claim", note: "What the label says, what was tested, and whether the two match." },
  { title: "Buy it, or put it back", note: "Either way, you’ll know why." },
];

function OneClaim() {
  return (
    <section className="bg-teal-900 text-white">
      <div className={`${WRAP} grid items-center gap-10 py-16 md:py-28 lg:grid-cols-[1fr_1.15fr] lg:gap-20`}>
        <div>
          <H2 className="!text-white"><T k="consumer.claim.title">We do the asking for you.</T></H2>
          <ol className="mt-8 max-w-[460px] border-t border-white/25">
            {STEPS.map(({ title, note }, i) => (
              <li key={title} className="grid grid-cols-[2.25rem_1fr] border-b border-white/25 py-5">
                <span aria-hidden className="font-display text-[26px] font-light leading-[1.15] text-yellow-500">{i + 1}</span>
                <span>
                  <span className="block font-display text-[26px] font-light leading-[1.15] tracking-[-0.02em]"><T k={`consumer.step.${i + 1}.title`}>{title}</T></span>
                  <span className="mt-1.5 block text-[17px] leading-[1.5] text-white/85"><T k={`consumer.step.${i + 1}.note`}>{note}</T></span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/methodology" className={`${LINK} mt-6 text-yellow-500`}>How we analyse a product <Go /></Link>
        </div>
        <div className="text-ink-950"><ClaimCard /></div>
      </div>
    </section>
  );
}

const ASKS = ["Is this purging, or a breakout?", "Has anyone with oily skin tried this?", "Do I need both of these serums?"];

function Community() {
  return (
    <section id="community" className="scroll-mt-20 bg-white">
      <div className="grid lg:grid-cols-2">
        <div className="relative min-h-[320px] overflow-hidden bg-cream-200 md:min-h-[460px]">
          <Image src="/images/creatives/hero-flatlay.jpg" alt="Serum, creams and tubes on a white cloth" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <Reveal className="px-5 py-14 sm:px-8 lg:max-w-[600px] lg:px-16 lg:py-28">
          <H2><T k="consumer.community.title">Ask people who’ve used it.</T></H2>
          <p className={`${BODY} mt-5`}><T k="consumer.community.lead">Our WhatsApp community is for the questions a label can’t answer. Post your shelf, compare notes, and hear from other shoppers.</T></p>
          <p className="mt-8 pb-3 text-[15px] text-ink-700"><T k="consumer.community.examples">Examples of what you can ask</T></p>
          <ul>
            {ASKS.map((q) => <li key={q} className="border-t border-ink-200 py-3.5 pl-[0.42em] -indent-[0.42em] font-display text-[22px] font-light leading-tight md:text-[25px]">“{q}”</li>)}
          </ul>
          <a href={WHATSAPP_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="group mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-lg bg-teal-600 px-7 text-[16px] font-bold text-white transition-[background-color,transform] hover:bg-teal-700 active:scale-[0.98] sm:w-auto">
            Join on WhatsApp <Go />
          </a>
        </Reveal>
      </div>
    </section>
  );
}

const READS = BLOG_POSTS.slice(0, 3);

/* One article leads and two follow, so there is an obvious first thing to read. */
function Reads() {
  return (
    <section id="learn" className="scroll-mt-20 bg-cream-200">
      <div className={`${WRAP} py-16 md:py-28`}>
        <H2><T k="home.reads.title">Latest reads</T></H2>
        <ul className="mt-8 grid gap-x-12 gap-y-6 md:mt-12 md:gap-y-8 lg:grid-cols-[1.35fr_1fr] lg:grid-rows-[auto_1fr]">
          {READS.map((post, i) => (
            <li key={post.slug} className={i === 0 ? "lg:row-span-2" : ""}>
              <Link href={`/blog/${post.slug}`} className={`group grid gap-4 ${i === 0 ? "" : "grid-cols-[112px_1fr] items-start sm:grid-cols-[176px_1fr] sm:gap-6"}`}>
                <span className="relative block aspect-[3/2] overflow-hidden rounded-lg bg-white">
                  <Image src={post.image} alt="" fill sizes={i === 0 ? "(min-width: 1024px) 620px, 100vw" : "176px"} className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${post.imageEffect === "blur-caution" ? "scale-105 blur-[3px]" : ""}`} />
                </span>
                <span>
                  <span className={`block font-display font-light tracking-[-0.02em] text-ink-950 decoration-1 underline-offset-4 group-hover:underline ${i === 0 ? "text-[28px] leading-[1.12] md:text-[38px]" : "text-[20px] leading-[1.2] md:text-[24px]"}`}>{post.title}</span>
                  <span className="mt-2 block text-[15px] text-ink-700">{post.readTime}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex flex-wrap gap-x-8">
          <Link href="/blog" className={`${LINK} text-teal-700`}><T k="home.reads.all">All articles</T></Link>
          <Link href="/education" className={`${LINK} text-teal-700`}>Learn to read a label <Go /></Link>
        </p>
      </div>
    </section>
  );
}

function Questions({ faqs }: { faqs: { q: string; a: string }[] }) {
  return (
    <section className="bg-white">
      <div className={`${WRAP} grid gap-8 py-16 md:py-24 lg:grid-cols-[1fr_1.7fr] lg:gap-16`}>
        <H2>Good questions.</H2>
        <div className="border-t border-ink-300">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group faq-smooth border-b border-ink-300">
              <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown size={20} aria-hidden className="flex-none transition-transform duration-300 group-open:rotate-180" />
              </summary>
              <p className="max-w-[580px] pb-6 text-[17px] leading-[1.65] text-ink-700">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Close() {
  return (
    <section className="bg-yellow-500 text-ink-950">
      <div className={`${WRAP} py-16 md:py-28`}>
        <h2 className="font-display text-[clamp(48px,9.4vw,132px)] font-light leading-[0.94] tracking-[-0.05em] [text-wrap:balance]">
          <T k="consumer.close.title">What’s in your basket?</T>
        </h2>
        <p className="mt-6 max-w-[520px] text-[18px] leading-[1.5] md:mt-8 md:text-[22px]"><T k="consumer.close.lead">Find out what the claims are worth before you pay, not after.</T></p>
        <CheckLink className="group mt-8 inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-lg bg-ink-950 px-8 text-[16px] font-bold text-white transition-[background-color,transform] hover:bg-teal-900 active:scale-[0.98] sm:w-auto md:mt-10">
          Check a product <Go />
        </CheckLink>
        <p className="mt-6 text-[16px]">
          <Link href="/products" className="inline-flex min-h-[44px] items-center font-bold underline underline-offset-4">Or browse what we’ve analysed</Link>
        </p>
      </div>
    </section>
  );
}

export default function ConsumerHome({ popular, stats, cards, faqs, times }: {
  popular: { label: string; href: string }[];
  stats: SiteStats;
  cards: ShelfCard[];
  faqs: { q: string; a: string }[];
  /** When each stored analysis is dated, newest first. */
  times: number[];
}) {
  return (
    <div className={`${css.page} font-sans text-ink-950`}>
      <Hero popular={popular} stats={stats} example={cards[0]} />
      <PickUp times={times} />
      <div className="bg-white pt-10 md:pt-16">
        <Shelf
          cards={cards}
          categories={[]}
          heading={
            <div className="grid gap-5 md:grid-cols-[1.4fr_1fr] md:items-end md:gap-12">
              <H2><T k="consumer.shelf.title">Fresh from the analyser.</T></H2>
              <p className={BODY}><T k="consumer.shelf.lead">Real products, analysed claim by claim. Open one to see what the evidence supports.</T></p>
            </div>
          }
        />
      </div>
      <div className="bg-white"><ShelfScoreBand /></div>
      <Pack />
      <OneClaim />
      <Community />
      <Reads />
      <JoinUs side="consumer" />
      <Questions faqs={faqs} />
      <Close />
    </div>
  );
}
