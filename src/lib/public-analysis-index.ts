import { listReviewIndex } from "@/lib/product-review-engine";
import { cataloguePathFor } from "@/lib/catalogue-dedupe";
import { absoluteUrl } from "@/lib/seo";

export type PublicAnalysis = {
  slug: string;
  productName: string;
  brand: string;
  reviewedAt: string;
  url: string;
  textUrl: string;
};

/** Match the public review sitemap's admission policy; neither retracted nor
 * deliberately noindex analyses may be republished by a discovery feed.
 * listReviewIndex paginates the live repository, unlike catalogue tiles.
 */
export async function listPublicAnalyses(): Promise<PublicAnalysis[]> {
  const bySlug = new Map<string, PublicAnalysis>();
  for (const row of await listReviewIndex()) {
    if (!row.slug || row.outOfSearch || cataloguePathFor(row.brand, row.productName)) continue;
    const path = "/analysis/" + encodeURIComponent(row.slug);
    bySlug.set(row.slug, { slug: row.slug, brand: row.brand, productName: row.productName,
      reviewedAt: row.reviewedAt, url: absoluteUrl(path), textUrl: absoluteUrl(path + "/text") });
  }
  return [...bySlug.values()].sort((a, b) => a.brand.localeCompare(b.brand, "en") ||
    a.productName.localeCompare(b.productName, "en") || a.slug.localeCompare(b.slug));
}

export function analysisName(row: Pick<PublicAnalysis, "brand" | "productName">): string {
  const brand = row.brand.trim();
  const name = row.productName.trim();
  return brand && !name.toLowerCase().startsWith(brand.toLowerCase()) ? brand + " " + name : name;
}
