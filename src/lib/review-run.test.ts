import { describe, expect, it } from "vitest";
import { interpretReviewResponse, REVIEW_ERROR_MESSAGE } from "./review-run";

describe("interpretReviewResponse", () => {
  it("opens the review's own page when the review comes back", () => {
    const out = interpretReviewResponse(200, { type: "product-review", review: { productSlug: "cosrx-bha-blackhead-power-liquid-4" } }, "cosrx bha");
    expect(out).toEqual({ kind: "done", slug: "cosrx-bha-blackhead-power-liquid-4" });
  });

  it("asks the person to sign in when the session is missing or expired", () => {
    expect(interpretReviewResponse(401, { error: "auth_required" }, "x")).toEqual({ kind: "auth" });
  });

  it("says today's analyses are used up, and does not confuse it with too many requests in a minute", () => {
    expect(interpretReviewResponse(429, { type: "daily-limit" }, "x")).toEqual({ kind: "daily-limit" });
    expect(interpretReviewResponse(429, { error: "Too many requests." }, "x")).toEqual({ kind: "error", error: "fail" });
  });

  it("offers the options when the product name is ambiguous", () => {
    const out = interpretReviewResponse(200, { type: "disambiguation", query: "cerave", options: [{ name: "CeraVe Moisturising Cream" }, { name: "CeraVe SA Cleanser" }] }, "cerave");
    expect(out).toEqual({ kind: "disambig", query: "cerave", options: [{ name: "CeraVe Moisturising Cream" }, { name: "CeraVe SA Cleanser" }] });
  });

  it("falls back to the typed query when the ambiguity response omits it", () => {
    const out = interpretReviewResponse(200, { type: "disambiguation", options: [{ name: "A" }] }, "typed");
    expect(out).toMatchObject({ kind: "disambig", query: "typed" });
  });

  it("maps busy, out-of-scope and failures to their own messages", () => {
    expect(interpretReviewResponse(503, {}, "x")).toEqual({ kind: "error", error: "busy" });
    expect(interpretReviewResponse(200, { error: "busy" }, "x")).toEqual({ kind: "error", error: "busy" });
    expect(interpretReviewResponse(200, { type: "out_of_scope" }, "x")).toEqual({ kind: "error", error: "scope" });
    expect(interpretReviewResponse(500, { type: "error" }, "x")).toEqual({ kind: "error", error: "fail" });
  });

  it("says so when a link did not identify a product, instead of calling it a failure", () => {
    expect(interpretReviewResponse(200, { type: "unidentified" }, "https://example.com/p/123")).toEqual({ kind: "error", error: "unidentified" });
    expect(REVIEW_ERROR_MESSAGE.unidentified).toMatch(/couldn't identify the product/i);
  });

  it("shows the popup, not a page, for a nutraceutical or a prescription drug", () => {
    expect(interpretReviewResponse(200, { type: "unrated", kind: "nutraceutical", productName: "H2Glow Drink Mix", brand: "H2Glow" }, "h2glow"))
      .toEqual({ kind: "unrated", unrated: "nutraceutical", productName: "H2Glow Drink Mix", brand: "H2Glow" });
    expect(interpretReviewResponse(200, { type: "unrated", kind: "prescription-drug", productName: "Aziderm 20% Cream" }, "aziderm"))
      .toEqual({ kind: "unrated", unrated: "prescription-drug", productName: "Aziderm 20% Cream", brand: "" });
    expect(interpretReviewResponse(200, { type: "unrated", kind: "drug", productName: "Daily Shield SPF 30", brand: "Shield" }, "shield"))
      .toEqual({ kind: "unrated", unrated: "drug", productName: "Daily Shield SPF 30", brand: "Shield" });
  });

  it("does not trust an unrated answer it cannot read: an unknown kind or no product name is a failure", () => {
    expect(interpretReviewResponse(200, { type: "unrated", kind: "cosmetic", productName: "X" }, "x")).toEqual({ kind: "error", error: "fail" });
    expect(interpretReviewResponse(200, { type: "unrated", kind: "nutraceutical" }, "x")).toEqual({ kind: "error", error: "fail" });
  });

  it("asks which product when the search was a brand or a kind of product, with the analysed products to open", () => {
    const suggestions = [{ name: "Cetaphil Gentle Skin Cleanser", slug: "cetaphil-gentle-skin-cleanser" }];
    expect(interpretReviewResponse(200, { type: "needs-product", query: "Cetaphil", brand: "Cetaphil", suggestions }, "cetaphil"))
      .toEqual({ kind: "needs-product", query: "Cetaphil", brand: "Cetaphil", suggestions });
    expect(interpretReviewResponse(200, { type: "needs-product", query: "Sunscreen", brand: null, suggestions: [] }, "sunscreen"))
      .toEqual({ kind: "needs-product", query: "Sunscreen", brand: null, suggestions: [] });
  });

  it("is never an error when the ask arrives with parts missing: it falls back to the typed query, no brand and no suggestions", () => {
    expect(interpretReviewResponse(200, { type: "needs-product" }, "typed")).toEqual({ kind: "needs-product", query: "typed", brand: null, suggestions: [] });
    expect(interpretReviewResponse(200, { type: "needs-product", brand: "", suggestions: "oops" }, "typed")).toEqual({ kind: "needs-product", query: "typed", brand: null, suggestions: [] });
  });

  it("keeps only the suggestions it can open: a name and a slug, both text", () => {
    const offer = { type: "needs-product", query: "q", suggestions: [{ name: "A", slug: "a" }], canAnalyse: true };
    expect(interpretReviewResponse(200, offer, "q")).toMatchObject({ kind: "needs-product", canAnalyse: true });
    expect(interpretReviewResponse(200, { ...offer, suggestions: [] }, "q")).not.toHaveProperty("canAnalyse");
    const out = interpretReviewResponse(200, { type: "needs-product", brand: "Plum", suggestions: [{ name: "A", slug: "a" }, { name: "no slug" }, { slug: "no-name" }, { name: 3, slug: "x" }, null, { name: "", slug: "empty" }] }, "plum");
    expect(out).toEqual({ kind: "needs-product", query: "plum", brand: "Plum", suggestions: [{ name: "A", slug: "a" }] });
  });

  it("treats a review with no slug as a failure rather than navigating nowhere", () => {
    expect(interpretReviewResponse(200, { type: "product-review", review: {} }, "x")).toEqual({ kind: "error", error: "fail" });
    expect(interpretReviewResponse(200, null, "x")).toEqual({ kind: "error", error: "fail" });
  });
});
