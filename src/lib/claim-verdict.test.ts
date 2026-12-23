import { describe, expect, it } from "vitest";
import { claimEvidencePct, claimVerdict, claimVerdicts, tallyOf } from "@/lib/claim-verdict";
import { reviewSections } from "@/lib/analyser-x";
import { makeReview } from "@/lib/review.fixtures";
import { makeInciEvidence } from "@/lib/review-verifier";
import type { ClaimAnalysis, ProductReview } from "@/lib/product-review-types";

const WHEN = "2026-12-01T00:00:00.000Z";
const URL = "https://incidecoder.com/products/x";
const LIST = ["Aqua", "Glycerin", "Glycolic Acid", "Niacinamide", "Ethylhexyl Methoxycinnamate", "Phenoxyethanol"];

const claim = (text: string, over: Partial<ClaimAnalysis> = {}): ClaimAnalysis => ({
  text, source: "brand page", types: ["functional"], primaryType: "functional", riskLevel: "low", evidenceLevel: 1, evidenceNote: "",
  absoluteLanguage: false, asciConcern: false, asciNote: null, drugBoundaryRisk: false, drugBoundaryNote: null, ...over,
});
const withList = (claimMap: ClaimAnalysis[]): ProductReview =>
  makeReview({ inciSourceUrl: URL, inciIngredients: LIST, inciEvidence: makeInciEvidence(URL, LIST.join(", "), WHEN, "Test Serum"), claimMap });
const noList = (claimMap: ClaimAnalysis[]): ProductReview => makeReview({ claimMap });
const verdictOf = (r: ProductReview) => claimVerdict(r.claimMap[0], r, r.inciIngredients as string[]).decision;

describe("a claim is publicly supported only with evidence (owner audit, 2026-12-01)", () => {
  it("a low-risk claim with no evidence needs proof: 'AWARD-WINNING', 'Suitable for 16+'", () => {
    expect(verdictOf(withList([claim("AWARD-WINNING Airbrush Flawless Foundation", { primaryType: "emotional", evidenceNote: "No specific award details provided." })]))).toBe("Needs proof");
    expect(verdictOf(withList([claim("Suitable for: 16+ years of age", { primaryType: "safety" })]))).toBe("Needs proof");
  });

  it("a test on the finished product supports a claim; a very-high-risk promise needs a clinical study", () => {
    expect(verdictOf(withList([claim("Lightweight texture", { evidenceLevel: 4 })]))).toBe("Publicly supported");
    expect(verdictOf(withList([claim("Reduces wrinkles", { riskLevel: "very-high", evidenceLevel: 5 })]))).toBe("Needs proof");
    expect(verdictOf(withList([claim("Reduces wrinkles", { riskLevel: "very-high", evidenceLevel: 6 })]))).toBe("Publicly supported");
  });

  it("'formulated with X' is supported by a verified list that names X, and not without one", () => {
    const c = claim("Formulated with Glycolic Acid and Niacinamide", { primaryType: "active", evidenceLevel: 3, evidenceNote: "Both are present in the retrieved INCI list." });
    expect(verdictOf(withList([c]))).toBe("Publicly supported");
    expect(verdictOf(noList([c]))).toBe("Needs proof");
  });

  it("'formulated with X' that also promises a result is about the result", () => {
    expect(verdictOf(withList([claim("Formulated with Niacinamide to reduce pores", { primaryType: "active", evidenceLevel: 2 })]))).toBe("Needs proof");
  });

  it("a free-from claim the verified list contradicts is not supported (Qurez: 'Oxybenzone & OMC free' with OMC listed)", () => {
    expect(verdictOf(withList([claim("Oxybenzone & Omc Free", { primaryType: "free-from" })]))).toBe("Not publicly supported");
  });

  it("a claim that contains an ingredient and works 'without drying' is not a free-from claim (Be Minimalist's salicylic cleanser, 2026-12-09)", () => {
    const text = "It contains Glycolic Acid in 2 forms, which provide deep cleaning, pore decongestion & sebum reduction without drying out the skin.";
    const r = withList([claim(text, { evidenceLevel: 3, evidenceNote: "Ingredient-level science only." })]);
    expect(claimVerdict(r.claimMap[0], r, LIST)).toMatchObject({ decision: "Needs proof", note: "Ingredient-level science only." });
  });

  it("a free-from claim the verified list bears out is supported; a vague one is not", () => {
    expect(verdictOf(withList([claim("Paraben-free", { primaryType: "free-from" })]))).toBe("Publicly supported");
    expect(verdictOf(withList([claim("Free from harmful chemicals and parabens", { primaryType: "free-from" })]))).toBe("Needs proof");
  });
});

describe("the Claims evidence row is the claim verdicts, not the model's score", () => {
  it("scores every claim: supported 1, needs proof ½, not supported 0", () => {
    const r = withList([claim("Lightweight", { evidenceLevel: 4 }), claim("AWARD-WINNING"), claim("Oxybenzone & Omc Free", { primaryType: "free-from" }), claim("Glowing skin")]);
    expect(tallyOf(claimVerdicts(r))).toEqual({ total: 4, supported: 1, ingredient: 0, needProof: 2, unsupported: 1 });
    expect(claimEvidencePct(r)).toBe(50);
  });

  it("a high model score does not make the row green when the claims shown are unproven, nor a low one red when they are proven", () => {
    const unproven = withList(Array.from({ length: 10 }, (_, i) => claim(`Claim ${i}`)));
    unproven.scores = { ...unproven.scores, claimEvidence: 20 };
    expect(reviewSections(unproven, claimEvidencePct(unproven)).claims).toBe("yellow");
    const proven = withList(Array.from({ length: 10 }, (_, i) => claim(`Claim ${i}`, { evidenceLevel: 5 })));
    proven.scores = { ...proven.scores, claimEvidence: 2 };
    expect(reviewSections(proven, claimEvidencePct(proven)).claims).toBe("green");
  });

  it("with no claims there is nothing to rate from verdicts", () => {
    expect(claimEvidencePct(withList([]))).toBeNull();
  });
});
