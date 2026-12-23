import type { Metadata } from "next";
import Link from "next/link";
import HeroSearch from "@/components/home/HeroSearch";

/* Any address that does not exist. Most arrivals are old product or ingredient links, so the page
   offers the product search and the four lists people were likely looking for. */

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const PLACES = [
  { href: "/products", label: "Products", text: "Every product we have analysed" },
  { href: "/ingredients", label: "Ingredients", text: "What an ingredient does and its concern level" },
  { href: "/brands", label: "Brands", text: "Brands with analysed products" },
  { href: "/blog", label: "Reads", text: "Articles on claims, labels and rules" },
];

export default function NotFound() {
  return (
    <section className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-12 md:pt-20 pb-20 md:pb-28">
      <p className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179] uppercase">Page not found</p>
      <h1 className="mt-4 font-display font-light text-[clamp(40px,5.2vw,68px)] leading-[1.04] tracking-[-0.02em] text-[#282828]">
        We checked. <span className="text-[#248179]">It isn&apos;t here.</span>
      </h1>
      <p className="mt-5 text-[16px] md:text-[18px] leading-[1.6] text-[#4a4a4a] max-w-[520px]">
        The page may have moved, or the link may have a typo. Search for the product instead.
      </p>
      <div className="relative z-20 mt-8 max-w-[540px]"><HeroSearch /></div>
      <ul className="mt-14 border-t border-[#e5dfd6] grid sm:grid-cols-2 sm:gap-x-12">
        {PLACES.map((p) => (
          <li key={p.href} className="border-b border-[#e5dfd6]">
            <Link href={p.href} className="group flex items-center justify-between gap-4 py-5">
              <span>
                <span className="block font-display font-light text-[24px] leading-tight text-[#282828] group-hover:text-[#248179] transition-colors">{p.label}</span>
                <span className="block mt-1 text-[14px] text-[#4a4a4a]">{p.text}</span>
              </span>
              <span aria-hidden className="text-[#248179] transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
