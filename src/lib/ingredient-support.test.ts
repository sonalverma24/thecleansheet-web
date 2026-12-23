/* "Ingredient-supported" (owner decision, 2026-12-23): an everyday claim whose ingredients are on the verified list, with no test found. */
import { describe, expect, it } from "vitest";
import { claimEvidencePct, claimVerdict, claimVerdicts, tallyOf } from "@/lib/claim-verdict";
import { namedOnList } from "@/lib/ingredient-support";
import { tallyLine } from "@/lib/pills-page";
import { makeReview } from "@/lib/review.fixtures";
import { makeInciEvidence } from "@/lib/review-verifier";
import type { ClaimAnalysis, ProductReview } from "@/lib/product-review-types";

const URL = "https://incidecoder.com/products/x";
const LIST = ["Aqua", "Glycerin", "Niacinamide", "Silica", "Tapioca Starch", "Zinc PCA", "Zinc Oxide", "Retinol", "Phenoxyethanol"];
const claim = (text: string, evidenceNote: string, over: Partial<ClaimAnalysis> = {}): ClaimAnalysis => ({
  text, source: "brand page", types: ["functional"], primaryType: "functional", riskLevel: "low", evidenceLevel: 2, evidenceNote,
  absoluteLanguage: false, asciConcern: false, asciNote: null, drugBoundaryRisk: false, drugBoundaryNote: null, ...over,
});
const review = (claimMap: ClaimAnalysis[], formulaLogic = 14): ProductReview => {
  const r = makeReview({ inciSourceUrl: URL, inciIngredients: LIST, inciEvidence: makeInciEvidence(URL, LIST.join(", "), "2026-12-01T00:00:00.000Z", "Test Fluid"), claimMap });
  return { ...r, scores: { ...r.scores, formulaLogic }, formulaLogic: { ...r.formulaLogic, claimOverreach: false } };
};
const verdict = (c: ClaimAnalysis, formula?: number) => claimVerdict(c, review([c], formula), LIST);
const NIA = "Niacinamide is present and has general research behind it.";

const MATTE = claim("Light & Matte Sunscreen for Oily Skin", "Formulated with silica, tapioca starch, and a fluid texture suitable for oily skin types", { evidenceLevel: 3 });
const BALANCES = claim("Balances oil & brightens skin", "Supported by ingredient functionality of Niacinamide and Zinc PCA, though specific brightening clinical trials on this exact fluid formula are not publicly detailed", { riskLevel: "medium" });

describe("the two WishCare claims the owner decided on", () => {
  it("a feel claim is supported by its ingredients, and says no test was found", () => {
    expect(verdict(MATTE)).toMatchObject({ decision: "Ingredient-supported", evidenceStatus: "Ingredient-level only", note: "Supported by Silica and Tapioca Starch. No test on the finished product was found." });
  });
  it("a result claim has ingredient-level support", () => {
    expect(verdict(BALANCES)).toMatchObject({ decision: "Ingredient-supported", note: "Niacinamide and Zinc PCA have ingredient-level support. No test on the finished product was found." });
  });
});

describe("what still needs proof", () => {
  it.each([
    ["a strong result", "Reduces wrinkles"], ["a strong result with a hedge in another clause", "Reduces Dark Spots & Supports Even Skin Tone"],
    ["a medical word, even hedged", "Helps treat acne"], ["a figure", "5% Niacinamide brightens skin"], ["a duration", "Long-lasting hydration"], ["hours", "100H hydration"],
    ["suitability", "Gentle on sensitive skin"], ["a side effect it does not have", "No dryness"], ["no white cast", "No white cast"], ["a fairness claim", "Lightens skin tone"],
    ["a comparison", "Absorbs faster than regular creams"], ["water resistance", "Water resistant"],
  ])("%s: %s", (_, text) => expect(verdict(claim(text, NIA)).decision).toBe("Needs proof"));

  it("a claim whose reason doubts it, names nothing on the list, or names an ingredient the list lacks", () => {
    expect(verdict(claim("Brightens skin", "Niacinamide is present, but the rinse-off format limits its contact time.")).decision).toBe("Needs proof");
    expect(verdict(claim("Brightens skin", "Niacinamide is below 1%.")).decision).toBe("Needs proof");
    expect(verdict(claim("Brightens skin", "General cosmetic properties.")).decision).toBe("Needs proof");
    expect(verdict(claim("Hydrates with hyaluronic acid", "Glycerin hydrates.")).decision).toBe("Needs proof");
  });
  it("nothing found at all (level 1), and a page with no verified list", () => {
    expect(verdict({ ...BALANCES, evidenceLevel: 1 }).decision).toBe("Needs proof");
    const r = makeReview({ claimMap: [BALANCES] });
    expect(claimVerdict(BALANCES, r, r.inciIngredients as string[]).decision).toBe("Needs proof");
  });
});

describe("what was already settled does not move", () => {
  it("a test on the finished product is still publicly supported, a drug-like claim still not", () => {
    expect(verdict({ ...MATTE, evidenceLevel: 4 }).decision).toBe("Publicly supported");
    expect(verdict({ ...BALANCES, riskLevel: "red-flag" }).decision).toBe("Not publicly supported");
  });
});

describe("'helps with' wording (owner decision, 2026-11-04)", () => {
  it("may name a stronger result when the formula is sound, and not when it is weak", () => {
    const c = claim("Helps reduce dark spots", NIA, { primaryType: "concern", riskLevel: "high" });
    expect(verdict(c).decision).toBe("Ingredient-supported");
    expect(verdict(c, 5).decision).toBe("Needs proof");
  });
});

describe("the rating and the counts", () => {
  it("counts ½, the same as needs proof, so the row does not move", () => {
    const unproven = { ...BALANCES, evidenceLevel: 1 as const };
    expect(claimEvidencePct(review([BALANCES, MATTE]))).toBe(50);
    expect(claimEvidencePct(review([BALANCES, unproven]))).toBe(claimEvidencePct(review([unproven, unproven])));
  });
  it("has its own count in the summary line", () => {
    const t = tallyOf(claimVerdicts(review([BALANCES, MATTE, claim("Reduces wrinkles", NIA)])));
    expect(t).toEqual({ total: 3, supported: 0, ingredient: 2, needProof: 1, unsupported: 0 });
    expect(tallyLine(t)).toBe("0 of 3 claims are publicly supported; 2 are ingredient-supported; 1 needs proof.");
  });
});

it("names an ingredient once, by its own name, and never water or a preservative", () => {
  expect(namedOnList("Aqua, Phenoxyethanol, Zinc PCA and niacinamide (Vitamin B3)", LIST)).toEqual(["Zinc PCA", "Niacinamide"]);
});
