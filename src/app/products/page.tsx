import type { Metadata } from "next";
import { SHARE_IMAGES } from "@/lib/seo";
import { ALL_BRANDS } from "@/data/brands";
import BrandsMarketplace from "@/components/registry/BrandsMarketplace";
import Link from "next/link";
import css from "@/components/registry/products.module.css";
import { listRepositoryCatalogueProducts } from "@/lib/product-review-engine";
import { forListing } from "@/lib/listing-product";
import { getSiteStats } from "@/lib/site-stats";

/* Live repository products are listed here, separately from brand profiles. */
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Browse Products · India's Independent Product Analyses",
  description:
    "Independent, science-backed analyses of India's beauty products. Marketing claims graded against real evidence, full ingredient analysis, regulatory checks, zero brand bias.",
  keywords: [
    "clean beauty brands India", "Minimalist analysis India", "best clean skincare brands India",
    "brand ingredient safety score", "skincare brand ranking India", "clean beauty certification India",
  ],
  alternates: { canonical: "https://thecleansheet.in/products" },
  openGraph: {
    title: "Product Analyses | The Clean Sheet™",
    description: "Independent analyses of Indian beauty products. Claims checked against proof, formulas read ingredient by ingredient.",
    url: "https://thecleansheet.in/products",
    type: "website",
    images: SHARE_IMAGES,
  },
};

const pageJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "The Clean Sheet Product Analysis Directory",
  description: "Independent product analyses covering ingredients, claims and publicly available evidence.",
  url: "https://thecleansheet.in/products",
  publisher: { "@type": "Organization", name: "The Clean Sheet", url: "https://thecleansheet.in" },
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Kept outside the component: the render-purity lint rule (correctly) flags a
// Date.now() call inside a component body, and this server page is revalidated
// every 5 minutes so "new in the last 30 days" is evaluated per revalidation.
function isWithinThirtyDays(iso: string): boolean {
  return Date.now() - new Date(iso).getTime() < THIRTY_DAYS_MS;
}

const norm = (brand: string, name: string) => `${brand} ${name}`.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export default async function ProductsPage() {
  // Live repository products join the catalogue in the same tile format,
  // newest first, skipping any product the curated catalogue already covers.
  // Stats are fetched separately (uncapped) so "products analysed" keeps
  // climbing past the number of products listed on the page.
  const [repoProducts, siteStats] = await Promise.all([
    listRepositoryCatalogueProducts(1000),
    getSiteStats(),
  ]);
  const staticProducts = ALL_BRANDS.flatMap((b) => b.products);
  const known = new Set(staticProducts.map((p) => norm(p.brand, p.productName)));
  const freshProducts = repoProducts
    .filter((p) => !known.has(norm(p.brand, p.productName)))
    // NEW badge: only the latest 5 arrivals actually visible in the list (30-day cap)
    .map((p, idx) => ({
      ...p,
      newArrival: idx < 5 && isWithinThirtyDays(p.analyzedAt),
    }));
  const allProducts = [...freshProducts, ...staticProducts].map(forListing);

  // Live counts come from one shared helper so every page quotes the same numbers.
  const n = (v: number) => v.toLocaleString("en-IN");
  const intro = `${n(siteStats.products)} products from ${n(siteStats.brands)} brands. Not here? Paste its link and we’ll analyse it, free.`;

  return (
    // The menu opens /products#registry: the anchor is the whole page, so the headline, the search and the first products are all in view.
    <div id="registry" className={`${css.page} scroll-mt-32 min-h-screen bg-white`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageJsonLd) }} />

      <header className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pt-7 sm:pt-10 pb-2 sm:pb-4">
        <h1 className={`${css.headline} font-display font-light text-[#282828]`}>
          <span className={css.line}><span>Find products worth</span></span>{" "}
          <span className={css.line}><span className="text-[#248179]">a closer look.</span></span>
        </h1>
      </header>

      <BrandsMarketplace products={allProducts} intro={allProducts.length ? intro : undefined} />

      {/* Every product is also listed on its brand's page (/brands/<brand>), with plain links search engines can follow; the old
          brand-grouped list of every product here repeated that, without the brand pages' merging of name variants ("Dot and Key"). */}
      <section className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12 pb-20 lg:pb-28">
        <Link href="/brands" className="group flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 border-t-2 border-[#282828] pt-6 focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#248179]">
          <span className="font-display font-light text-[clamp(32px,5vw,60px)] leading-[1.02] tracking-[-0.03em] text-[#282828] transition-colors duration-100 group-hover:text-[#248179]">Or start with a brand.</span>
          <span className="inline-flex min-h-11 items-center gap-2 text-[17px] font-semibold text-[#1d6b64]">
            Browse all {n(siteStats.brands)} brands <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-1">→</span>
          </span>
        </Link>
      </section>
    </div>
  );
}
