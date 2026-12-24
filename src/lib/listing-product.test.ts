import { describe, expect, it } from "vitest";
import type { ProductScorecard } from "@/data/brands/types";
import { compareTypeOf } from "./compare-group";
import { shelfNote } from "./home-shelf";
import { forListing } from "./listing-product";
import { getDisplayPrice } from "./product-card-helpers";
import { EMPTY_FILTERS, computeFacets, filterAndSort } from "./registry-filters";

const product = (n: number, over: Partial<ProductScorecard>): ProductScorecard =>
  ({
    productName: `Product ${n}`, slug: `product-${n}`, brand: "Acme", brandSlug: "acme", priceRange: `Rs.${n * 100}–${n * 150}`,
    productType: "leave-on", concern: "", summary: "A long note about this product. ".repeat(12), score: 60 + n, scoreLabel: "Good", image: "",
    pillars: [{ heavy: "x".repeat(500) }], keyActives: [], ingredients: [], pass_badges: ["a"], warn_badges: [], info_badges: [], indiaContext: "Long text",
    analyzedAt: `2026-11-${String(10 + n)}`, freshReview: true, reviewTier: "approved", targetUser: "Long text", ...over,
  }) as unknown as ProductScorecard;

// Each product is findable through a different field, so dropping any one of them fails a search below.
const full = [
  product(1, { productName: "Daily Sunscreen SPF 50", category: "sunscreen", pill: { key: "green", marker: "green" } }),
  product(2, { brand: "Dermabrand", keyActives: [{ name: "Niacinamide 10%", function: "brightening" }] as ProductScorecard["keyActives"] }),
  product(3, { ingredients: [{ name: "Glycerin", function: "humectant", note: "long" }] as unknown as ProductScorecard["ingredients"] }),
  product(4, { concern: "acne, oily skin", subCategory: "Face Serum", price: 1450 }),
  product(5, { concernTags: ["pigmentation"], suitabilityTags: ["pregnancy"], skinTypeTags: ["combination"] }),
  product(6, { claimsMade: ["Hypoallergenic"], category: "Shampoo", reviewTier: "not-recommended", summary: "Short note." }),
];
const light = full.map(forListing);
const slugs = (list: ProductScorecard[]) => list.map((p) => p.slug);

describe("the lighter products sent to /products", () => {
  it("finds the same products, in the same order, by every field the search reads", () => {
    for (const query of ["sunscreen", "dermabrand", "niacinamide", "brightening", "glycerin", "acne", "serum", "pigmentation", "pregnancy", "combination", "hypoallergenic", "shampoo"]) {
      const find = (list: ProductScorecard[]) => slugs(filterAndSort(list, { filters: EMPTY_FILTERS, query, sort: "best_match" }));
      expect(find(full).length, query).toBeGreaterThan(0);
      expect(find(light), query).toEqual(find(full));
    }
  });

  it("sorts the same way", () => {
    for (const sort of ["newest", "standing", "price_asc", "price_desc", "name"] as const) {
      const run = (list: ProductScorecard[]) => slugs(filterAndSort(list, { filters: EMPTY_FILTERS, query: "", sort }));
      expect(run(light), sort).toEqual(run(full));
    }
  });

  it("shows the same filters, price, note and comparison type", () => {
    expect(computeFacets(light, EMPTY_FILTERS, "")).toEqual(computeFacets(full, EMPTY_FILTERS, ""));
    expect(light.map(getDisplayPrice)).toEqual(full.map(getDisplayPrice));
    expect(light.map(compareTypeOf)).toEqual(full.map(compareTypeOf));
    expect(light.map((p) => shelfNote(p.summary))).toEqual(full.map((p) => shelfNote(p.summary)));
  });

  it("leaves the full analysis behind", () => {
    expect(JSON.stringify(light)).not.toMatch(/heavy|humectant|Long text/);
  });
});
