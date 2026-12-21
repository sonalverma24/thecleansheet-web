import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/product-review-engine", () => ({
  listReviewIndex: vi.fn(async () => [
    { slug: "brand-product", brand: "Brand", productName: "Brand Product", reviewedAt: "2026-12-01" },
    { slug: "brand-product", brand: "Brand", productName: "Brand Product", reviewedAt: "2026-12-01" },
    { slug: "hidden", brand: "Brand", productName: "Hidden", reviewedAt: "", outOfSearch: true },
    { slug: "duplicate", brand: "Brand", productName: "Catalogue item", reviewedAt: "" },
  ]),
}));
vi.mock("@/lib/catalogue-dedupe", () => ({
  cataloguePathFor: (_brand: string, name: string) => name === "Catalogue item" ? "/brands/brand/item" : null,
}));

import { analysisName, listPublicAnalyses } from "@/lib/public-analysis-index";

describe("public analysis discovery", () => {
  it("uses canonical live reviews, removes duplicate and noindex entries", async () => {
    const entries = await listPublicAnalyses();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      slug: "brand-product",
      url: "https://thecleansheet.in/analysis/brand-product",
      textUrl: "https://thecleansheet.in/analysis/brand-product/text",
    });
    expect(analysisName(entries[0])).toBe("Brand Product");
  });
});
