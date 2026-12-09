import Link from "next/link";
import { HeroReveal } from "@/components/motion/Motion";
import HeroSearch from "./HeroSearch";
import HeroMagnifier from "./HeroMagnifier";
import { T } from "@/components/site-copy/SiteCopy";

/* Hero: the promise, a search that runs the review in place, and the flatlay.
   Phone layout follows the mobile design: stacked, a swipeable row of popular
   checks, and the photo with a magnifier and a checklist that ticks as it passes. The photo,
   magnifier and checklist live in HeroMagnifier. */

export default function HomeHero({ popular }: { popular: { label: string; href: string }[] }) {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-6 sm:pt-10 lg:pt-8 pb-10 sm:pb-12 lg:pb-[72px] grid grid-cols-1 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] gap-8 sm:gap-12 lg:gap-16 items-center">
      <div className="flex flex-col gap-5 md:gap-7">
        <HeroReveal>
          <p className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179] uppercase">
            <T k="home.hero.eyebrow">Evidence led personal care & beauty</T>
          </p>
        </HeroReveal>
        <HeroReveal delay={0.05}>
          <h1 className="font-display font-light text-[clamp(46px,5.2vw,74px)] leading-none tracking-[-0.025em] text-[#282828] text-balance">
            <T k="home.hero.title1">Before you buy,</T>
            <br />
            <span className="text-[#248179]"><T k="home.hero.title2">see the proof.</T></span>
          </h1>
        </HeroReveal>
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
