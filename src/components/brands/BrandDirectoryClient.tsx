"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PortfolioStanding, StandingColor, StandingCounts } from "@/lib/brand-directory";
import BrandLogo from "./BrandLogo";
import { COLOR, productCountOf, sortBrands, type BrandCardData, type BrandSort } from "./brand-directory-shared";

export type { BrandCardData, BrandSort } from "./brand-directory-shared";
export { productCountOf, sortBrands } from "./brand-directory-shared";

const NAMES: Record<PortfolioStanding, string> = {
  green: "Mostly Green", yellow: "Mostly Yellow", red: "Mostly Red",
  mixed: "Mixed", limited: "Limited coverage", unrated: "Not rated",
};
const FILTERS: { key: "all" | PortfolioStanding; label: string }[] = [
  { key: "all", label: "All" }, { key: "green", label: "Mostly Green" }, { key: "yellow", label: "Mostly Yellow" },
  { key: "mixed", label: "Mixed" }, { key: "red", label: "Mostly Red" }, { key: "limited", label: "Limited coverage" }, { key: "unrated", label: "Not rated" },
];
const WITH_STANDING: PortfolioStanding[] = ["green", "yellow", "red", "mixed"];

function Dot({ color, hollow = false, size = 9 }: { color: StandingColor; hollow?: boolean; size?: number }) {
  return <span aria-hidden className="flex-none rounded-full box-border" style={{ width: size, height: size, ...(hollow ? { border: "1.5px solid " + COLOR[color] } : { background: COLOR[color] }) }} />;
}

const mixText = (c: StandingCounts) => `${c.green} green · ${c.yellow} yellow · ${c.red} red`;
const mixLabel = (c: StandingCounts) => `${c.green} green, ${c.yellow} yellow, ${c.red} red` + (c.unrated ? `, ${c.unrated} awaiting a rating` : "");

function originLine(b: BrandCardData): string {
  const parts = [b.founded, b.countryOfOrigin].filter(Boolean);
  return parts.length ? (b.founded ? "Founded " : "") + parts.join(" · ") : "";
}

function RatedRow({ brand }: { brand: BrandCardData }) {
  const { counts, ratedCount } = brand;
  const lead: StandingColor = brand.standing === "green" || brand.standing === "yellow" || brand.standing === "red" ? brand.standing : "unrated";
  const width = (n: number) => String((n / Math.max(ratedCount, 1)) * 100) + "%";
  const origin = originLine(brand);
  return (
    <Link href={"/brands/" + brand.slug}
      className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,2.2fr)_minmax(0,1fr)_72px] lg:gap-4 items-center px-3 py-2.5 min-h-[56px] border-b border-[#efe9e0] text-[#282828] hover:bg-[#f9f8f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#248179]">
      <span className="flex items-center gap-3 min-w-0">
        <BrandLogo name={brand.name} logoUrl={brand.logoUrl} size={32} />
        <span className="flex flex-col min-w-0">
          <span className="font-semibold text-[15px] truncate group-hover:text-[#248179]">{brand.name}</span>
          {origin && <span className="text-[12px] text-[#55504d] truncate">{origin}</span>}
        </span>
      </span>
      <span className="flex items-center gap-2 text-[14px]"><Dot color={lead} hollow={brand.standing === "mixed"} />{NAMES[brand.standing]}</span>
      <span className="col-span-2 lg:col-span-1 flex flex-wrap items-center gap-x-3 gap-y-1 lg:flex-col lg:items-start">
        <span role="img" aria-label={mixLabel(counts)} className="flex w-[120px] flex-none h-2 rounded-full overflow-hidden gap-0.5 bg-[#efe9e0]">
          {(["green", "yellow", "red"] as const).map((c) => counts[c] > 0 ? <span key={c} style={{ width: width(counts[c]), background: COLOR[c] }} /> : null)}
        </span>
        <span className="text-[13px] text-[#4a4a4a] whitespace-nowrap">{mixText(counts)}</span>
      </span>
      <span className="hidden lg:inline text-[13px] text-[#4a4a4a]">{ratedCount} of {productCountOf(brand)} rated</span>
      <span className="hidden lg:inline text-[13px] font-semibold text-[#248179] text-right">View <span aria-hidden>→</span></span>
    </Link>
  );
}

function LimitedCard({ brand }: { brand: BrandCardData }) {
  const { counts } = brand;
  const dots: { color: StandingColor; hollow: boolean }[] = [
    ...Array.from({ length: counts.green }, () => ({ color: "green" as const, hollow: false })),
    ...Array.from({ length: counts.yellow }, () => ({ color: "yellow" as const, hollow: false })),
    ...Array.from({ length: counts.red }, () => ({ color: "red" as const, hollow: false })),
    ...Array.from({ length: counts.unrated }, () => ({ color: "unrated" as const, hollow: true })),
  ];
  return (
    <Link href={"/brands/" + brand.slug}
      className="flex items-center justify-between gap-2 min-h-[44px] rounded-[10px] border border-[#efe9e0] px-3 py-2.5 text-[#282828] hover:bg-[#f9f8f7] hover:border-[#248179] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#248179]">
      <span className="text-[14px] font-semibold min-w-0 truncate">{brand.name}</span>
      <span role="img" aria-label={mixLabel(counts)} className="flex gap-[3px] flex-none">
        {dots.map((d, i) => <Dot key={i} color={d.color} hollow={d.hollow} />)}
      </span>
    </Link>
  );
}

function SectionHead({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-wrap justify-between items-baseline gap-x-3 gap-y-1 mb-2.5">
      <h2 className="font-display font-light text-[26px] text-[#282828]">{title}</h2>
      <span className="text-[13px] text-[#55504d]">{note}</span>
    </div>
  );
}

const brandWord = (n: number) => (n === 1 ? "brand" : "brands");

export default function BrandDirectoryClient({ brands }: { brands: BrandCardData[] }) {
  const [search, setSearch] = useState("");
  const [standing, setStanding] = useState<"all" | PortfolioStanding>("all");
  const [sort, setSort] = useState<BrandSort>("products");

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: brands.length };
    for (const b of brands) out[b.standing] = (out[b.standing] ?? 0) + 1;
    return out;
  }, [brands]);

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = brands.filter((brand) => {
      const searchMatch = !query || [brand.name, brand.description, brand.countryOfOrigin].some((part) => part?.toLowerCase().includes(query));
      return searchMatch && (standing === "all" || brand.standing === standing);
    });
    return sortBrands(filtered, sort);
  }, [brands, search, standing, sort]);

  // No product has been analysed yet: say so, instead of a search box and an empty result.
  if (!brands.length) {
    return (
      <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pb-24">
        <div className="rounded-2xl border border-[#e5dfd6] bg-[#f7faf9] px-6 py-12 sm:py-16 text-center">
          <h2 className="font-display font-light text-[26px] sm:text-[32px] leading-[1.15] text-[#282828]">Brands appear here as we analyse their products</h2>
          <p className="mt-3 mx-auto max-w-[520px] text-[15px] leading-[1.6] text-[#555]">
            There is no analysed product to list a brand for right now. Analyse a product and its brand is listed here, with every other product of that brand we have analysed.
          </p>
          <Link href="/products" className="mt-7 inline-flex h-12 items-center rounded-lg bg-[#248179] px-6 text-[14px] font-bold text-white transition-colors hover:bg-[#1d6b64]">
            Analyse a product
          </Link>
        </div>
      </section>
    );
  }

  const rated = shown.filter((b) => WITH_STANDING.includes(b.standing));
  const limited = shown.filter((b) => b.standing === "limited");
  const unrated = shown.filter((b) => b.standing === "unrated");

  return (
    <>
      <section className="border-y border-[#efe9e0] bg-[#f9f8f7] py-3.5">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2.5">
            <label className="flex-[1_1_280px]">
              <span className="sr-only">Search brands</span>
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${brands.length} ${brandWord(brands.length)}`}
                className="w-full h-11 rounded-[10px] border border-[#e5dfd6] bg-white px-3.5 text-[15px] outline-none focus:border-[#248179]" />
            </label>
            <label>
              <span className="sr-only">Sort brands</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as BrandSort)}
                className="h-11 rounded-[10px] border border-[#e5dfd6] bg-white px-3 text-[14px] text-[#282828]">
                <option value="products">Most products first</option>
                <option value="name">A to Z</option>
                <option value="green">Greenest first</option>
              </select>
            </label>
          </div>
          <div role="group" aria-label="Filter by portfolio standing" className="flex flex-wrap gap-1.5">
            {FILTERS.filter((f) => f.key === "all" || counts[f.key]).map((f) => {
              const on = standing === f.key;
              return (
                <button key={f.key} type="button" aria-pressed={on} onClick={() => setStanding(f.key)}
                  className={"h-9 px-3.5 rounded-full text-[13px] border cursor-pointer transition-colors " + (on ? "bg-[#248179] text-white border-[#248179] font-semibold" : "bg-white text-[#282828] border-[#e5dfd6] hover:border-[#248179]")}>
                  {f.label} <span className="opacity-75">{counts[f.key] ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pt-6 pb-2 flex flex-col gap-7">
        <p aria-live="polite" className="sr-only">{shown.length} {brandWord(shown.length)} shown</p>

        {!shown.length && (
          <div className="rounded-xl border border-dashed border-[#e5dfd6] p-6 text-center text-[#4a4a4a]">
            No brand matches that search. <Link href="/contact" className="text-[#248179] underline underline-offset-4">Ask us to analyse it.</Link>
          </div>
        )}

        {rated.length > 0 && (
          <div className="flex flex-col">
            <SectionHead title="Brands with a portfolio standing" note={`${rated.length} ${brandWord(rated.length)} · 3+ rated products`} />
            <div aria-hidden className="hidden lg:grid grid-cols-[minmax(0,2.4fr)_minmax(0,1.3fr)_minmax(0,2.2fr)_minmax(0,1fr)_72px] gap-4 px-3 py-2 border-b border-[#e5dfd6] text-[11px] tracking-[0.12em] font-semibold text-[#55504d]">
              <span>BRAND</span><span>STANDING</span><span>PRODUCT RATINGS</span><span>COVERAGE</span><span />
            </div>
            {rated.map((b) => <RatedRow key={b.slug} brand={b} />)}
          </div>
        )}

        {limited.length > 0 && (
          <div className="flex flex-col">
            <SectionHead title="Limited coverage" note={`${limited.length} ${brandWord(limited.length)} · 1 to 2 rated products, too few for a standing`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {limited.map((b) => <LimitedCard key={b.slug} brand={b} />)}
            </div>
          </div>
        )}

        {unrated.length > 0 && (
          <div className="flex flex-col">
            <SectionHead title="Analysed, awaiting a rating" note={`${unrated.length} ${brandWord(unrated.length)} · not enough public evidence yet`} />
            <div className="flex flex-wrap gap-2">
              {unrated.map((b) => (
                <Link key={b.slug} href={"/brands/" + b.slug}
                  className="text-[13px] text-[#4a4a4a] rounded-full border border-[#e1ddd8] bg-[#f6f4f1] px-3.5 py-2 hover:border-[#248179] hover:text-[#248179]">
                  {b.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
