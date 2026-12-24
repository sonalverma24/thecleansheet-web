import type { ProductScorecard } from "@/data/brands/types";

/** The card prints up to 150 characters (shelfNote). A little more is sent, so it still knows when to end with "…". */
const SUMMARY_MAX = 200;

/* What /products sends to the phone for each product. The list, its search and its filters read a handful of fields; the full analysis (every
   ingredient's notes, the claim checks, the pillars) belongs to the product's own page. Sending all of it made the page about 1 MB.
   Everything registry-filters.ts, compare-group.ts and MarketCard.tsx read is kept, so what the list finds and shows is the same. */
export function forListing(p: ProductScorecard): ProductScorecard {
  return {
    productName: p.productName, slug: p.slug, brand: p.brand, brandSlug: p.brandSlug,
    priceRange: p.priceRange, price: p.price, productType: p.productType, category: p.category, subCategory: p.subCategory,
    concern: p.concern, summary: (p.summary ?? "").replace(/\s+/g, " ").trim().slice(0, SUMMARY_MAX), image: p.image,
    score: p.score, scoreLabel: p.scoreLabel, reviewTier: p.reviewTier, pill: p.pill, glance: p.glance,
    analyzedAt: p.analyzedAt, freshReview: p.freshReview, newArrival: p.newArrival,
    concernTags: p.concernTags, suitabilityTags: p.suitabilityTags, skinTypeTags: p.skinTypeTags, claimsMade: p.claimsMade,
    keyActives: (p.keyActives ?? []).map((a) => ({ name: a.name, function: a.function }) as ProductScorecard["keyActives"][number]),
    ingredients: (p.ingredients ?? []).map((i) => ({ name: i.name }) as ProductScorecard["ingredients"][number]),
    pillars: [], pass_badges: [], warn_badges: [], info_badges: [], indiaContext: "",
  };
}
