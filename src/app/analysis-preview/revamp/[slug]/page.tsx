/* Local preview of the revamped product page on real stored analyses (read with the public key, nothing is written). Never served in production. */

import Link from "next/link";
import { notFound } from "next/navigation";
import { deriveVerdict, listRepositoryCatalogueProducts } from "@/lib/product-review-engine";
import { pillsFor } from "@/lib/pills-for-review";
import { ProductPageRevamp } from "@/components/scorecards/revamp/ProductPageRevamp";
import { alternativesFor } from "@/components/scorecards/revamp/alternatives";
import { storedReviews } from "../../stored/_data";

export const dynamic = "force-dynamic";

const EXAMPLES = [
  ["Yellow", "foxtale-daily-glow-sunscreen"],
  ["Red", "garnier-garnier-skin-naturals-micellar-oil-infused-cleansing-water"],
  ["Green", "baby-sebamed-sebamed-50-high-sun-lotion"],
  ["Medicine", "acnefree-adapalene-gel"],
] as const;

export default async function RevampPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { slug } = await params;
  const [stored, tiles] = await Promise.all([storedReviews([slug]), listRepositoryCatalogueProducts(1000)]);
  const review = stored.get(slug);
  if (!review) notFound();
  const { product, brand, model } = pillsFor(review, deriveVerdict(review));
  return (
    <>
      <nav aria-label="Preview examples" className="bg-[#f1ece3] text-[13px] text-[#282828]">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-5 px-5 sm:px-10">
          <span className="text-[#55504d]">Preview</span>
          {EXAMPLES.map(([label, s]) => <Link key={s} href={`/analysis-preview/revamp/${s}`} aria-current={s === slug ? "page" : undefined} className={`inline-flex min-h-[44px] items-center ${s === slug ? "font-semibold" : "underline underline-offset-4"}`}>{label}</Link>)}
          <Link href={`/analysis-preview/stored/${slug}`} className="inline-flex min-h-[44px] items-center underline underline-offset-4 sm:ml-auto">See the current page</Link>
        </div>
      </nav>
      <ProductPageRevamp product={product} brand={brand} model={model} slug={slug} alternatives={alternativesFor(slug, model.pill.marker, tiles)} hrefFor={(s) => `/analysis-preview/revamp/${s}`} />
    </>
  );
}
