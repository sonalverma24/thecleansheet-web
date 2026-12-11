import Link from "next/link";
import { HeroReveal } from "@/components/motion/Motion";
import HeroSearch from "./HeroSearch";
import HeroMagnifier from "./HeroMagnifier";
import { T } from "@/components/site-copy/SiteCopy";
import { CountUp } from "./HomeMotion";
import type { SiteStats } from "@/lib/site-stats";

/* Hero: the promise, a search that runs the review in place, and the flatlay.
   Phone layout follows the mobile design: stacked, a swipeable row of popular
   checks, and the photo with a magnifier and a checklist that ticks as it passes. The photo,
   magnifier and checklist live in HeroMagnifier. */

export default function HomeHero({ popular, stats }: { popular: { label: string; href: string }[]; stats?: SiteStats }) {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-6 sm:pt-10 lg:pt-8 pb-10 sm:pb-12 lg:pb-[72px] grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] gap-8 sm:gap-12 lg:gap-16 items-center">
      <div className="flex flex-col gap-5 md:gap-7">
        <HeroReveal>
          <p className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179] uppercase">
            <T k="home.hero.eyebrow">Evidence led personal care & beauty</T>
          </p>
        </HeroReveal>
        {/* Each line rises out of its own mask (CSS only, so it ends in place without JS). */}
        <h1 className="font-display font-light text-[clamp(46px,5.2vw,74px)] leading-none tracking-[-0.025em] text-[#282828] text-balance">
          <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
            <span className="block animate-title-rise" style={{ animationDelay: "0.08s" }}><T k="home.hero.title1">Before you buy,</T></span>
          </span>
          <span className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
            <span className="block animate-title-rise text-[#248179]" style={{ animationDelay: "0.22s" }}>
              <span className="relative inline-block">
                <T k="home.hero.title2">see the proof.</T>
                {/* a hand-drawn underline that draws itself in */}
                <svg aria-hidden viewBox="0 0 300 14" preserveAspectRatio="none" className="absolute left-0 -bottom-[0.08em] w-full h-[0.16em] overflow-visible">
                  <path d="M3 9 C 70 3, 150 2, 297 7" fill="none" stroke="#d2ff34" strokeWidth="5" strokeLinecap="round" pathLength={1} className="animate-draw-line" />
                </svg>
              </span>
            </span>
          </span>
        </h1>
        <HeroReveal delay={0.1}>
          <p className="text-[16px] md:text-[18px] leading-[1.55] md:leading-[1.6] text-[#4a4a4a] max-w-[500px] text-pretty">
            <T k="home.hero.lead">Find out what a skincare product claims, what the evidence actually supports, and whether it meets an independent standard. Less guesswork. Better buying decisions.</T>
          </p>
        </HeroReveal>
        <HeroReveal delay={0.15}>
          <HeroSearch />
          {popular.length > 0 && (
            <div className="mt-3 md:mt-4 flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 md:mx-0 md:px-0 md:flex-wrap md:items-center md:gap-x-4 md:gap-y-1 text-[13px] text-[#4a4a4a]">
              <span className="hidden md:inline"><T k="home.hero.popular">Popular checks:</T></span>
              {popular.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className="flex-none whitespace-nowrap border border-[#e5dfd6] rounded-full px-3.5 py-[9px] font-bold text-[#248179] md:border-0 md:rounded-none md:p-0 md:font-normal md:underline md:underline-offset-[3px]"
                >
                  {p.label}
                </Link>
              ))}
            </div>
          )}
          {stats && (
            <dl className="mt-6 grid grid-cols-3 max-w-[520px] border-y border-[#e5dfd6] divide-x divide-[#e5dfd6]">
              {([
                [stats.products, "products analysed"],
                [stats.brands, "brands covered"],
                [stats.ingredients, "ingredients explained"],
              ] as const).map(([n, label]) => (
                <div key={label} className="py-3 px-3 first:pl-0 flex flex-col gap-0.5">
                  <dt className="order-2 text-[11px] md:text-[12px] leading-tight text-[#4a4a4a]">{label}</dt>
                  <dd className="order-1 font-display font-light text-[26px] md:text-[32px] leading-none text-[#282828]"><CountUp value={n} /></dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-4 text-[13px] leading-[1.5] text-[#4a4a4a] max-w-[520px]">
            <T k="home.hero.footnote">*Independent certification is separate from the web evidence checked through the analyser tool.</T>
          </p>
        </HeroReveal>
      </div>

      <HeroReveal delay={0.1}>
        <div className="relative">
          <HeroMagnifier />
        </div>
      </HeroReveal>
    </section>
  );
}
