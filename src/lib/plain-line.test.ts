import { describe, expect, it } from "vitest";
import type { ProductReview } from "./product-review-types";
import { factualLine, loadedWordsIn, withPlainLine } from "./plain-line";

const review = (line: string, extra: Partial<ProductReview> = {}): ProductReview => ({
  brand: "Acme", productName: "Oil Free Moisturizer", category: "Moisturizer",
  keyActivesRead: [{ name: "Glycerin" }, { name: "Betaine" }],
  verdict: { cleanSheetTakeaway: line }, ...extra,
} as unknown as ProductReview);

describe("the product line", () => {
  it("keeps a line that states facts", () => {
    const r = review("A light moisturizer. Glycerin and betaine help skin hold water.");
    expect(withPlainLine(r)).toBe(r);
  });
  it("replaces praise with what is in the product", () => {
    const r = withPlainLine(review("An honestly marketed, well-engineered moisturizer that delivers precisely what its formulation promises."));
    expect(r.verdict.cleanSheetTakeaway).toBe("A moisturizer with Glycerin and Betaine.");
  });
  it("replaces a line that runs long", () => {
    expect(withPlainLine(review(Array(41).fill("word").join(" "))).verdict.cleanSheetTakeaway).toMatch(/^A moisturizer with/);
  });
  it("does not read a brand's own name as praise", () => {
    expect(loadedWordsIn("Proven Honest Derma's serum with 2% alpha arbutin.", ["Proven Honest Derma"])).toEqual([]);
    expect(loadedWordsIn("A proven serum.")).toEqual(["proven"]);
  });
  it("matches whole words only", () => {
    expect(loadedWordsIn("A lip balm that dries to a consolidated film.")).toEqual([]);
  });
  it("says only the type when no actives are held", () => {
    expect(factualLine(review("", { category: "Eye cream", keyActivesRead: [] }))).toBe("An eye cream.");
  });
});
