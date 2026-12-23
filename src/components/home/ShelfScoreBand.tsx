import Link from "next/link";
import { T } from "@/components/site-copy/SiteCopy";
import { Reveal } from "@/components/motion/Motion";
import { SHELF_PATH } from "@/lib/scorecards/shelf-score";

export default function ShelfScoreBand() {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pb-12 sm:pb-28">
      <Reveal>
        <div className="rounded-[14px] bg-[#EDF8F7] p-6 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5 md:gap-10">
          <div className="max-w-[620px]">
            <h2 className="font-display font-light text-[clamp(28px,3.4vw,40px)] leading-[1.1] tracking-[-0.01em] text-[#282828]"><T k="home.shelf_score.title">Are you buying the proof, or the promise?</T></h2>
            <p className="mt-3 text-[15px] md:text-[16px] leading-[1.6] text-[#4a4a4a]"><T k="home.shelf_score.text">Take the Smart Shelf Score: 12 quick questions, about 2 minutes, and the one habit to change first.</T></p>
          </div>
          <Link href={SHELF_PATH} className="shrink-0 inline-flex min-h-[50px] items-center justify-center rounded-lg bg-[#248179] px-6 text-[15px] font-bold text-white transition-colors hover:bg-[#1d6b64]"><T k="home.shelf_score.cta">Get my score</T></Link>
        </div>
      </Reveal>
    </section>
  );
}
