import { describe, expect, it } from "vitest";
import { claimVerdicts, claimsAtShownLevel, tallyOf, unprovenPart } from "@/lib/claim-verdict";
import { makeReview } from "@/lib/review.fixtures";
import { makeInciEvidence } from "@/lib/review-verifier";
import type { ClaimAnalysis } from "@/lib/product-review-types";

const URL = "https://incidecoder.com/products/x";
const LIST = ["Aqua", "Glycerin", "Niacinamide", "Ethylhexyl Triazone", "Phenoxyethanol"];
const claim = (text: string, evidenceLevel: number, evidenceNote: string, over: Partial<ClaimAnalysis> = {}): ClaimAnalysis => ({
  text, source: "brand page", types: ["functional"], primaryType: "functional", riskLevel: "low", evidenceLevel: evidenceLevel as ClaimAnalysis["evidenceLevel"], evidenceNote,
  absoluteLanguage: false, asciConcern: false, asciNote: null, drugBoundaryRisk: false, drugBoundaryNote: null, ...over,
});
const lines = (claims: ClaimAnalysis[], list = LIST) =>
  claimVerdicts(makeReview({ inciSourceUrl: URL, inciIngredients: list, inciEvidence: makeInciEvidence(URL, list.join(", "), "2026-12-01T00:00:00.000Z", "Test"), claimMap: claims }));
const labels = (claims: ClaimAnalysis[], list = LIST) => lines(claims, list).map((l) => [l.claim, l.decision]);

describe("SPF and PA are two claims with two tests", () => {
  it("a lab result supports both, and shows the measured SPF (Dot & Key)", () => {
    const l = lines([claim("SPF 50+ PA++++", 6, "In-vivo SPF testing as per IS 17494 : 2025 (ISO 24444 : 2019, MOD) by CCFT Laboratories Pvt. Ltd. reported an in-vivo SPF of 71.38 and PA++++ rating.")]);
    expect(l.map((x) => [x.claim, x.decision])).toEqual([["SPF 50+", "Publicly supported"], ["PA++++", "Publicly supported"]]);
    expect(l[0].note).toBe("A test by CCFT Laboratories measured SPF 71.38.");
  });
  it("an SPF result does not prove PA, which keeps the flag (Asaya)", () => {
    expect(lines([claim("SPF 50 PA++++", 5, "A graphic from CCFT Laboratories Pvt. Ltd. states 'In-Vivo Test Results. Method: ISO 24444:2019' with a measured SPF of 60.780. The PA++++ claim is stated but not explicitly quantified in the provided test results.")]).map((l) => [l.claim, l.decision, l.flag]))
      .toEqual([["SPF 50", "Publicly supported", undefined], ["PA++++", "Publicly supported", "Report needed"]]);
  });
  it("the brand saying 'in-vivo tested' counts as supported, always with the flag (Foxtale)", () => {
    const l = lines([
      claim("SPF 50 PA++++", 6, "Claim is supported by 'In-Vivo Tested' statements across multiple brand and retailer sources, indicating a clinical study on the finished product."),
      claim("In-Vivo Tested", 6, "The brand explicitly states the product is 'In-Vivo Tested' for SPF and PA ratings, which refers to testing on human skin."),
    ]);
    expect(l.map((x) => [x.decision, x.flag])).toEqual(Array(3).fill(["Publicly supported", "Report needed"]));
    expect(tallyOf(l)).toMatchObject({ supported: 3, flagged: 3, needProof: 0 });
    expect(l[0].note).toContain("The brand says it was tested in vivo");
  });
  it("a real result carries no flag, and an SPF statement does not tick a UVA claim", () => {
    expect(lines([claim("SPF 50", 6, "An in-vivo report by CCFT Laboratories measured SPF of 71.38.")])[0].flag).toBeUndefined();
    const l = lines([claim("SPF 50", 5, "Brand states it is in-vivo tested."), claim("Broad-spectrum protection", 4, "Has UV filters.")]);
    expect(l.map((x) => x.decision)).toEqual(["Publicly supported", "Needs proof"]);
  });
  it("another claim resting on the same statement is flagged too", () => {
    expect(lines([claim("Helps prevent tanning", 5, "High SPF protection, confirmed by in-vivo testing, supports this.")])[0]).toMatchObject({ decision: "Publicly supported", flag: "Report needed" });
  });
  it("published results are not flagged, and two PA grades are not both ticked", () => {
    expect(lines([claim("Boosts new hair growth in 8 weeks", 6, "Backed by brand-hosted in-vivo test result highlights.")])[0].flag).toBeUndefined();
    const l = lines([claim("SPF 50 PA++++", 5, "Brand states in-vivo tested."), claim("SPF 50 PA+++", 5, "Brand states in-vivo tested.")]);
    expect(l.filter((x) => x.claim.startsWith("PA")).map((x) => x.decision)).toEqual(["Needs proof", "Needs proof"]);
  });
  it("UV filters on the list, a test of another product, and a missing report are not a test", () => {
    for (const note of ["Backed by a hybrid filter system (Zinc Oxide, Tinosorb S).", "Claimed 'In-Vivo Tested' on the brand's page (as seen for similar product).", "No ISO 24444 in-vivo test report is publicly visible."])
      expect(lines([claim("SPF 50", 4, note)])[0]).toMatchObject({ decision: "Needs proof", note: expect.stringContaining("We found no SPF test") });
  });
  it("a measured SPF below the label does not support it", () => {
    expect(lines([claim("SPF 50", 6, "An in-vivo report by CCFT Laboratories measured SPF of 38.2.")])[0]).toMatchObject({ decision: "Needs proof", note: expect.stringContaining("lower than the 50") });
  });
  it("keeps the rest of the claim, and says the same SPF once", () => {
    const l = labels([claim("Lightweight, aqua-charged SPF 50 PA++++ with no white cast", 1, ""), claim("SPF 50 PA++++", 1, "")]).map(([c]) => c);
    expect(l).toEqual(["SPF 50", "PA++++", "Lightweight, aqua-charged with no white cast"]);
  });
  it("blue light is not covered by an SPF or PA test", () => {
    expect(labels([claim("Protects from UVA, UVB and blue light", 6, "A certificate by CCFT Laboratories shows In-Vivo SPF 54.242 and In-Vitro PA++++.")]).map(([, d]) => d)).toEqual(["Publicly supported", "Needs proof"]);
  });
});

describe("found by the scan of every stored product (2026-12-24)", () => {
  it("the same promise in other words gets the same label", () => {
    const filters = "Broad-spectrum coverage standard for physical zinc oxide filters.";
    for (const t of ["Protects against both UVA & UVB radiations", "Broad-spectrum protection", "Ultimate protection against ultra long UVA rays"]) expect(lines([claim(t, 4, filters)])[0].decision, t).toBe("Needs proof");
    for (const t of ["Dermatologically Tested", "Derma tested", "Dermat-tested", "Allergy tested", "Ophthalmologist-tested.", "Dermatologically and ophthalmologically tested"]) expect(lines([claim(t, 4, "Brand states testing was done.")])[0].decision, t).toBe("Needs proof");
  });
  it("the headline names only the half of a claim that lacks proof", () => {
    const text = "Shields skin from harmful UVA, UVB & blue light rays";
    expect(unprovenPart(text, makeReview({ claimMap: [claim("SPF 50 PA++++", 6, "Brand states in-vivo tested."), claim(text, 4, "Supported by modern filters.")] }))).toBe("the blue light part");
    expect(unprovenPart(text, makeReview({ claimMap: [claim(text, 4, "Supported by modern filters.")] }))).toBeNull();
  });
  it("a certificate's reference number is not read as a denial", () => {
    expect(lines([claim("Dermatologically Tested & Non-Irritant", 5, "Supported by a publicly visible Patch Test Certificate (Protocol No. C3B03444).")])[0].decision).toBe("Publicly supported");
  });
  it("a claim of safety for pregnant women is never supported", () => {
    expect(lines([claim("safe for all skin types, including pregnant and lactating women", 4, "A review confirms 'Pregnancy Compatible'.")])[0].decision).toBe("Needs proof");
  });
  it("what is left of a split claim reads as a sentence, and keeps its UV half honest", () => {
    const l = lines([claim("Maximum Broad-Spectrum Defense (SPF 50+ PA++++): Powered by new-generation filters, avobenzone-free", 1, "No ISO 24444 in-vivo test report is publicly visible.")]);
    expect(l[2]).toMatchObject({ claim: "Maximum Broad-Spectrum Defense: Powered by new-generation filters, avobenzone-free", decision: "Needs proof" });
  });
  it("the Test transparency row does not claim a study the page says it could not find", () => {
    const level = (note: string) => claimsAtShownLevel(makeReview({ claimMap: [claim("SPF 50 PA++++", 6, note)] }))[0].evidenceLevel;
    expect(level("Brand states in-vivo tested.")).toBe(4);
    expect(level("An in-vivo report by CCFT Laboratories measured SPF of 71.38.")).toBe(6);
  });
});

describe("non-comedogenic, tested and ethical claims", () => {
  const one = (c: ClaimAnalysis, list = LIST) => lines([c], list)[0];
  it("no pore-clogging ingredient on the list is ingredient support, not proof", () => {
    expect(one(claim("Non-Comedogenic", 4, "Brand states the formula is non-comedogenic."))).toMatchObject({ decision: "Ingredient-supported" });
    expect(one(claim("Non-Comedogenic", 4, "Brand claim."), [...LIST, "Isopropyl Myristate"])).toMatchObject({ decision: "Needs proof", note: expect.stringContaining("Isopropyl Myristate") });
    expect(one(claim("Hypoallergenic, non-comedogenic", 4, "Brand claim.")).decision).toBe("Needs proof");
  });
  it("a pore-clogging test supports it, whatever is on the list", () => {
    expect(one(claim("Non-comedogenic", 5, "Clinical testing confirmed the sunscreen does not clog pores or cause comedones."), [...LIST, "Laminaria Digitata Extract"]).decision).toBe("Publicly supported");
  });
  it("dermatologically tested, vegan and cruelty-free need a lab or a certificate", () => {
    expect(one(claim("Dermatologically Tested", 4, "Brand states the product is dermatologically tested.")).decision).toBe("Needs proof");
    expect(one(claim("Dermatologically Tested", 5, "Patch Test Certificate from Cliantha Research.")).decision).toBe("Publicly supported");
    expect(one(claim("Vegan", 4, "Brand states the product is vegan.")).decision).toBe("Needs proof");
    expect(one(claim("Cruelty Free", 5, "Certified by Cruelty Free International (Leaping Bunny logo). [cite: REPORT]"))).toMatchObject({ decision: "Publicly supported", note: "Certified by Cruelty Free International (Leaping Bunny logo)." });
    expect(one(claim("Vegan and cruelty-free", 1, "The INCI lists Whey Protein.", { riskLevel: "red-flag" })).decision).toBe("Not publicly supported");
  });
  it("pregnancy is never supported", () => expect(one(claim("Pregnancy/Lactation: Safe", 6, "Tested by Cliantha Research.")).decision).toBe("Needs proof"));
});
