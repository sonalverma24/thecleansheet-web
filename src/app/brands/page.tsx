import type { Metadata } from "next";
import Link from "next/link";
import BrandDirectoryClient from "@/components/brands/BrandDirectoryClient";
import { COLOR, type BrandCardData } from "@/components/brands/brand-directory-shared";
import { brandInsights, INSIGHT_TONE as TONE } from "@/components/brands/brand-insights";
import { getBrandDirectory, type StandingColor, type StandingCounts } from "@/lib/brand-directory";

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
  },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Summary({ brands }: { brands: readonly BrandCardData[] }) {
  const totals: StandingCounts = { green: 0, yellow: 0, red: 0, unrated: 0 };
  for (const b of brands) for (const c of Object.keys(totals) as StandingColor[]) totals[c] += b.counts[c];
  const products = totals.green + totals.yellow + totals.red + totals.unrated;
  if (!products) return null;
  const parts: { color: StandingColor; label: string }[] = [
    { color: "green", label: "green" }, { color: "yellow", label: "yellow" }, { color: "red", label: "red" }, { color: "unrated", label: "awaiting a rating" },
  ];
  const fill = (c: StandingColor) => (c === "unrated" ? "#e1ddd8" : COLOR[c]);
  return (
    <div className="rounded-2xl border border-[#e5dfd6] px-5 py-[18px] flex flex-col gap-3">
      <p className="text-[14px] text-[#4a4a4a]">
        <strong className="font-display font-light text-[30px] text-[#282828]">{products}</strong>{" "}
        {products === 1 ? "product" : "products"} analysed across <strong className="text-[#282828]">{plural(brands.length, "brand", "brands")}</strong>
      </p>
      <div role="img" aria-label={`Of ${products} products: ` + parts.map((p) => `${totals[p.color]} ${p.label}`).join(", ")} className="flex h-2.5 rounded-full overflow-hidden gap-0.5">
        {parts.map((p) => totals[p.color] > 0 ? <span key={p.color} style={{ width: String((totals[p.color] / products) * 100) + "%", background: fill(p.color) }} /> : null)}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-[#4a4a4a]">
        {parts.map((p) => (
          <li key={p.color} className="flex items-center gap-1.5">
            <span aria-hidden className="w-2 h-2 rounded-full box-border" style={{ background: fill(p.color), border: p.color === "unrated" ? "1px solid #6f6a66" : undefined }} />
            {totals[p.color]} {p.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function BrandsPage() {
  const brands = await getBrandDirectory();
  const cards: BrandCardData[] = brands.map((brand) => ({
    slug: brand.slug,
    name: brand.name,
    description: brand.description,
    founded: brand.founded,
    logoUrl: brand.logoUrl,
    countryOfOrigin: brand.countryOfOrigin,
    indiaPresence: brand.indiaPresence,
    globalPresence: brand.globalPresence,
    counts: brand.counts,
    ratedCount: brand.ratedCount,
    standing: brand.standing,
    leadingColor: brand.leadingColor,
  }));
  const insights = brandInsights(cards);

  return (
    <div className="min-h-screen bg-white">
      <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pt-9 pb-6 grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:gap-12 lg:items-end">
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#248179]">For consumers / Browse brands</p>
          <h1 className="font-display font-light text-[34px] sm:text-[44px] leading-[1.08] tracking-[-0.02em] text-[#282828]">
            Know the brand <span className="text-[#248179]">behind the product.</span>
          </h1>
          <p className="text-[16px] leading-[1.5] text-[#4a4a4a] max-w-[560px]">
            Every brand with a product we have analysed. See how its products rate at a glance, then open the brand for the evidence.
          </p>
        </div>
        <Summary brands={cards} />
      </section>

      {insights.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pb-7 grid gap-3 lg:grid-cols-3">
          {insights.map((i) => (
            <Link key={i.label} href={i.href} className="flex flex-col gap-0.5 rounded-xl border px-4 py-3.5 text-[#282828] hover:shadow-sm transition-shadow" style={{ background: TONE[i.tone].bg, borderColor: TONE[i.tone].border }}>
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold" style={{ color: TONE[i.tone].label }}>{i.label}</span>
              <span className="text-[15px]"><strong>{i.name}</strong> · {i.detail}</span>
            </Link>
          ))}
        </section>
      )}

      <BrandDirectoryClient brands={cards} />

      <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pt-7 pb-10 flex flex-col gap-5">
        <div className="rounded-2xl bg-[#174039] text-white px-6 py-[22px] flex flex-wrap items-center justify-between gap-5">
          <div className="flex flex-col gap-1">
            <p className="font-display font-light text-[24px] leading-[1.2]">Missing a brand? <span className="text-[#d2ff34]">You choose, we analyse.</span></p>
            <p className="text-[14px] text-[#d4f2ef]">Tell us the product and its analysis appears here.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/contact" className="rounded-lg bg-[#d2ff34] px-[18px] py-3 text-[14px] font-semibold text-[#282828] hover:bg-[#c3ef22]">Request an analysis</Link>
            <Link href="/products" className="rounded-lg border border-[#a8e4df] px-[18px] py-[11px] text-[14px] font-semibold text-white hover:bg-white/10">Check a product now</Link>
          </div>
        </div>
        <p className="text-[12px] leading-relaxed text-[#55504d] max-w-[880px]">
          How to read this: a portfolio standing is the most common colour among a brand&apos;s rated products, and appears once 3 or more are rated.
          It reflects only the products we have analysed, never the whole brand. Missing information is shown as awaiting a rating, never as negative.
        </p>
      </section>
    </div>
  );
}
