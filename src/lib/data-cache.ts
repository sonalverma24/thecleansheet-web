/* Shared Next.js data-cache tags for the two big catalogue reads.

   Every listing page, ingredient page and brand page used to read the whole
   product_reviews table (about 2 MB of JSON) and the whole ingredients table on
   each render. With ISR on hundreds of pages and crawlers hitting them, that ran
   ~86,000 full-table reads a month and drained the Supabase Disk IO budget.
   The reads are now cached once across all pages and serverless instances, and
   refreshed when a review or ingredient is written (bustCatalogueCache) or after
   CATALOGUE_TTL_S at the latest. */

import { revalidateTag } from "next/cache";

export const PRODUCT_REVIEWS_TAG = "product-reviews";
export const INGREDIENTS_TAG = "ingredients";
export const CATALOGUE_TTL_S = 3600;

/** Drop the cached catalogue reads so the next render reads fresh rows. Safe outside a Next request (tests, scripts). */
export function bustCatalogueCache(...tags: string[]): void {
  for (const tag of tags.length ? tags : [PRODUCT_REVIEWS_TAG, INGREDIENTS_TAG]) {
    try { revalidateTag(tag, { expire: 0 }); } catch { /* not inside a Next request */ }
  }
}
