import { describe, expect, it } from "vitest";
import { deriveVerdict, markClaimCorroboration } from "@/lib/product-review-engine";
import { claim, makeReview } from "@/lib/review.fixtures";
import type { ClaimAnalysis } from "@/lib/product-review-types";

/* Regression: "Cetaphil Facial Cleanser" was stored as Not Recommended because
   "Fragrance-free" (cetaphil.in copy for a different product, Gentle Skin Cleanser) was
   set against an INCIDecoder list for another formula that contains Parfum. The claim
   had been "corroborated" by a Nykaa search page. A free-from contradiction may only
   stand when a page about THIS product was read, so uncorroborated it must not count. */

const fragranceFree = (corroborated: boolean | undefined): ClaimAnalysis => ({
  ...claim, text: "Fragrance-free", types: ["free-from"], primaryType: "free-from", riskLevel: "red-flag",
  evidenceLevel: 1, evidenceNote: "The retrieved INCI lists Parfum, which contradicts the claim.", corroborated,
});

const withParfum = (corroborated: boolean | undefined) =>
  makeReview({ claimMap: [fragranceFree(corroborated)], inciIngredients: ["Aqua", "Glycerin", "Sodium Laureth Sulfate", "Parfum", "Phenoxyethanol"] });

describe("free-from contradiction needs a corroborating page about this product", () => {
  it("stands when the claim was found on the product's own page", () => {
    expect(deriveVerdict(withParfum(true)).tier).toBe("not-recommended");
  });
  it("does not count when no page about this product was read", () => {
    expect(deriveVerdict(withParfum(undefined)).tier).not.toBe("not-recommended");
  });
  it("does not count when the claim was not found in the page that was read", () => {
    expect(deriveVerdict(withParfum(false)).tier).not.toBe("not-recommended");
  });
});

/* Guardrail 2 must not let the contradicting ingredient vouch for the claim it contradicts.
   Da Membrane's product page names "Fragrance" once - as an ingredient - and makes no
   fragrance-free claim, yet the claim was marked corroborated by the bare word. */
const PAD = "Hydrates skin, soothes irritation and supports the barrier. Suitable for everyday use morning and night. ".repeat(6);
const claimsOf = (text: string) => {
  const r = makeReview({ claimMap: [fragranceFree(undefined)] });
  markClaimCorroboration(r, text);
  return r.claimMap[0].corroborated;
};

describe("markClaimCorroboration on a free-from claim", () => {
  it("is not corroborated by the ingredient it contradicts", () => {
    expect(claimsOf(`${PAD} Alcohol Free. Paraben Free. Ingredients: Purified Water, Niacinamide, Panthenol, Fragrance, Sodium Benzoate. Product Benefits`)).toBe(false);
  });
  it("is corroborated when the page asserts it", () => {
    expect(claimsOf(`${PAD} Suitable for all skin types, this fragrance-free and paraben-free cleanser cleans gently.`)).toBe(true);
    expect(claimsOf(`${PAD} Free from parabens, sulphates and fragrance.`)).toBe(true);
    expect(claimsOf(`${PAD} Made without added fragrance.`)).toBe(true);
  });
  it("leaves a non-free-from claim on the simple word match", () => {
    const r = makeReview({ claimMap: [{ ...claim, text: "Cures dandruff", riskLevel: "red-flag", drugBoundaryRisk: true, corroborated: undefined }] });
    markClaimCorroboration(r, `${PAD} This shampoo helps with dandruff.`);
    expect(r.claimMap[0].corroborated).toBe(true);
  });
});
