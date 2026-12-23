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

/* Kept on the process, not in this module: Next bundles pages and route handlers (the sitemaps) separately, so each has its own copy of this file. */
type SharedReads = Map<string, { tag: string; read: Promise<unknown> }>;
const onProcess = globalThis as typeof globalThis & { __tcsSharedReads?: SharedReads };
const sharedReads: SharedReads = (onProcess.__tcsSharedReads ??= new Map());

/** One database read shared by every caller in this process that asks for `key` while it runs. unstable_cache does not do this:
    pages rendering side by side with an empty cache each start their own read. Call it INSIDE the unstable_cache callback, never
    around it, so every page still registers its cache tags.
    While the site is being built the answer is also kept for the life of the build worker, as the data cache is only written once a
    page is finished. A live server keeps nothing after the read ends, so it never serves older rows than before. A failed read is
    never kept: the next caller reads again. */
export function sharedRead<T>(key: string, tag: string, read: () => Promise<T>): Promise<T> {
  const running = sharedReads.get(key);
  if (running) return running.read as Promise<T>;
  const entry = { tag, read: read() };
  const forget = () => { if (sharedReads.get(key) === entry) sharedReads.delete(key); };
  sharedReads.set(key, entry);
  entry.read.then(() => { if (process.env.NEXT_PHASE !== "phase-production-build") forget(); }, forget);
  return entry.read;
}

/** Drop the cached catalogue reads so the next render reads fresh rows. Safe outside a Next request (tests, scripts). */
export function bustCatalogueCache(...tags: string[]): void {
  for (const tag of tags.length ? tags : [PRODUCT_REVIEWS_TAG, INGREDIENTS_TAG]) {
    // A read that began before this write must not answer a page that asks after it.
    for (const [key, entry] of sharedReads) if (entry.tag === tag) sharedReads.delete(key);
    try { revalidateTag(tag, { expire: 0 }); } catch { /* not inside a Next request */ }
  }
}
