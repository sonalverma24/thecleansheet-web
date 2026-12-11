import Link from "next/link";
import { T } from "@/components/site-copy/SiteCopy";

export default function ClosingCta() {
  return (
    <section className="relative overflow-hidden bg-[#282828] text-white">
      <div aria-hidden className="pointer-events-none absolute -bottom-1/2 -left-[10%] w-[60%] aspect-square rounded-full bg-[radial-gradient(circle,rgba(36,129,121,0.35),transparent_60%)] animate-glow-drift" />
      <div className="relative max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 py-12 md:py-[72px] flex flex-col items-stretch md:flex-row md:flex-wrap md:items-center md:justify-between gap-4 md:gap-8">
        <div className="flex flex-col gap-3">
          <span className="font-display font-light text-[clamp(32px,4vw,48px)] leading-[1.08] tracking-[-0.01em]">
            <T k="home.closing.title1">Proof is the new beauty</T> <span className="text-[#d2ff34]"><T k="home.closing.title2">essential.</T></span>
          </span>
          <span className="text-[14px] md:text-[15px] text-[#b0a8a4]"><T k="home.closing.text">Start with the product you’ve been thinking about buying.</T></span>
        </div>
        <Link
          href="/products"
          className="group bg-white hover:bg-[#d2ff34] text-[#282828] rounded-lg h-[50px] md:h-auto inline-flex items-center justify-center gap-2 px-[22px] md:py-3.5 text-[15px] md:text-[14px] font-bold transition-[background-color,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(210,255,52,0.25)]"
        >
          <T k="home.closing.cta">Check a product</T>
          <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </section>
  );
}
