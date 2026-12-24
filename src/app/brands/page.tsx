import type { Metadata } from "next";
import { SHARE_IMAGES } from "@/lib/seo";
import Link from "next/link";
import BrandDirectoryClient from "@/components/brands/BrandDirectoryClient";
import { collageImages } from "@/components/brands/BrandCollage";
import type { BrandCardData } from "@/components/brands/brand-directory-shared";
import css from "@/components/brands/brands.module.css";
import { getBrandDirectory } from "@/lib/brand-directory";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Beauty Brands in India: Independent Product Analyses",
  description: "Explore independent product analyses by beauty brand. See the distribution of product standings and published brand facts, manufacturing disclosures and community sentiment.",
  alternates: { canonical: "https://thecleansheet.in/brands" },
  openGraph: {
    title: "Browse Beauty Brands | The Clean Sheet",
    description: "What do we know about the products, company and evidence behind a beauty brand?",
    url: "https://thecleansheet.in/brands",
    type: "website",
    images: SHARE_IMAGES,
  },
};

export default async function BrandsPage() {
  const brands = await getBrandDirectory();
  const cards: BrandCardData[] = brands.map((brand) => ({
    slug: brand.slug,
    name: brand.name,
    description: brand.description,
    founded: brand.founded,
    countryOfOrigin: brand.countryOfOrigin,
    counts: brand.counts,
    ratedCount: brand.ratedCount,
    standing: brand.standing,
    images: collageImages(brand.products),
  }));

  return (
    <div className={`${css.page} min-h-screen bg-white`}>
      <header className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pt-10 lg:pt-14 pb-4">
        <h1 className={`${css.headline} font-display font-light text-[#282828]`}>
          <span className={css.line}><span>Know the brand</span></span>{" "}
          <span className={css.line}><span className="text-[#248179]">behind the product.</span></span>
        </h1>
        <p className="mt-5 max-w-[52ch] text-[17px] sm:text-[19px] leading-[1.55] text-[#4a4a4a]">
          Every brand with a product we have analysed. See how its products rate, then open the brand for the evidence.
        </p>
      </header>

      <BrandDirectoryClient brands={cards} />

      <section className="mt-16 lg:mt-24 bg-[#174039] text-white">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 py-14 lg:py-20 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-20 lg:items-end">
          <div>
            <h2 className="font-display font-light text-[clamp(36px,5.6vw,68px)] leading-[1.02] tracking-[-0.03em] text-white text-balance">
              Missing a brand? <span className="text-[#d6ff3e]">You choose, we analyse.</span>
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/products" className="inline-flex min-h-12 items-center rounded-lg bg-[#d6ff3e] px-6 text-[16px] font-semibold text-[#282828] transition-[background-color,scale] duration-100 hover:bg-[#e3ff72] active:scale-[0.97]">Check a product now</Link>
              <Link href="/contact" className="inline-flex min-h-12 items-center rounded-lg border border-[#a8e4df] px-6 text-[16px] font-semibold text-white transition-[background-color,scale] duration-100 hover:bg-white/10 active:scale-[0.97]">Request an analysis</Link>
            </div>
          </div>
          <div className="text-[15px] leading-[1.65] text-[#d4f2ef]">
            <h3 className="font-sans text-[16px] font-semibold tracking-normal text-white">How to read this page</h3>
            <p className="mt-2">
              “Mostly green” means green is the most common colour among a brand&apos;s rated products. We say it only once three or more are rated.
              It covers the products we have analysed, never the whole brand. Not rated is missing information, not a bad result.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
