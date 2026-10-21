import { describe, expect, it } from "vitest";
import { applyCatchAllDisclosure, catchAllCeiling, catchAllKind, findCatchAllIngredients } from "@/lib/inci-catchall";
import { reconcileScores } from "@/lib/product-review-engine";
import type { ProductReview } from "@/lib/product-review-types";

const named = [
  "Aqua", "Glycerin", "Cocamidopropyl Betaine", "Sodium Cocoyl Isethionate", "Cocos Nucifera (Coconut) Oil",
  "Butyrospermum Parkii (Shea) Butter", "Tocopherol", "Phenoxyethanol", "Parfum", "CI 77891",
];

describe("catchAllKind", () => {
  it("flags a bare soap base and its variants", () => {
    expect(catchAllKind("Soap Base")).toBe("base");
    expect(catchAllKind("Glycerin Soap Base")).toBe("base");
    expect(catchAllKind("natural melt and pour base")).toBe("base");
    expect(catchAllKind("Shampoo Base*")).toBe("base");
  });
  it("accepts a base that names what is inside it", () => {
    expect(catchAllKind("Soap Base (Sodium Palmate, Sodium Cocoate, Glycerin, Aqua)")).toBeNull();
  });
  it("still flags a base with only one named part", () => {
    expect(catchAllKind("Soap Base (Glycerin)")).toBe("base");
  });
  it("flags blends and complexes, but not a disclosed one", () => {
    expect(catchAllKind("Proprietary Herbal Blend")).toBe("blend");
    expect(catchAllKind("Essential Oil Mix")).toBe("blend");
    expect(catchAllKind("Herbal Complex (Neem, Tulsi, Aloe Vera)")).toBeNull();
  });
  it("flags a bare q.s. entry that names nothing", () => {
    expect(catchAllKind("QS")).toBe("qs");
    expect(catchAllKind("Q.S.")).toBe("qs");
  });
  it("lets q.s. stand when the ingredient is still named", () => {
    expect(catchAllKind("Aqua q.s.")).toBeNull();
    expect(catchAllKind("Purified Water (Q.S.)")).toBeNull();
    expect(catchAllKind("Water q.s. to 100%")).toBeNull();
    expect(catchAllKind("Perfume (Q.S.)")).toBeNull();
    expect(catchAllKind("Fragrance q.s.")).toBeNull();
  });
  it("still flags a q.s. entry whose name is itself a catch-all", () => {
    expect(catchAllKind("Base QS")).toBe("base");
    expect(catchAllKind("Gel Base: q.s.")).toBe("base");
  });
  it("flags generic placeholders", () => {
    for (const g of ["Natural Extracts", "Essential Oils", "Preservatives", "Other Ingredients", "Herbal Extract", "Colour", "Others"]) {
      expect(catchAllKind(g), g).toBe("generic");
    }
  });
  it("leaves real INCI names alone", () => {
    for (const n of named) expect(catchAllKind(n), n).toBeNull();
    expect(catchAllKind("Cocos Nucifera (Coconut) Oil")).toBeNull();
    expect(catchAllKind("Aloe Barbadensis Leaf Extract")).toBeNull();
    expect(catchAllKind("Rosa Damascena Flower Oil")).toBeNull();
  });
});

describe("findCatchAllIngredients", () => {
  it("returns each catch-all once, in list order", () => {
    const hits = findCatchAllIngredients(["Soap Base", ...named, "Herbal Blend", "soap base"]);
    expect(hits).toEqual([
      { name: "Soap Base", kind: "base" },
      { name: "Herbal Blend", kind: "blend" },
    ]);
  });
  it("finds nothing in a fully named list", () => {
    expect(findCatchAllIngredients(named)).toEqual([]);
  });
});

describe("catchAllCeiling", () => {
  it("leaves a clean list at the full 20", () => {
    expect(catchAllCeiling([])).toBe(20);
  });
  it("holds a base to 7 and other catch-alls to 12", () => {
    expect(catchAllCeiling([{ name: "Soap Base", kind: "base" }])).toBe(7);
    expect(catchAllCeiling([{ name: "Herbal Blend", kind: "blend" }])).toBe(12);
    expect(catchAllCeiling([{ name: "QS", kind: "qs" }])).toBe(12);
  });
  it("treats three or more as a pattern", () => {
    const three = (["blend", "qs", "generic"] as const).map((kind, i) => ({ name: `x${i}`, kind }));
    expect(catchAllCeiling(three)).toBe(7);
  });
});

describe("reconcileScores with a disclosure ceiling", () => {
  const raw = { priceFairness: 8, claimClarity: 12, claimEvidence: 16, ingredientTransparency: 19, formulaLogic: 12, consumerSuitability: 8, platformConsistency: 8 };
  it("lowers only ingredientTransparency, and the total follows", () => {
    const base = reconcileScores(raw).scores;
    const capped = reconcileScores(raw, { disclosureCeiling: 7 }).scores;
    expect(capped.ingredientTransparency).toBe(7);
    expect(capped.total).toBe(base.total - 12);
  });
  it("never raises a score the model already marked down", () => {
    expect(reconcileScores({ ...raw, ingredientTransparency: 4 }, { disclosureCeiling: 12 }).scores.ingredientTransparency).toBe(4);
  });
  it("is idempotent: reconciling the result again changes nothing", () => {
    const once = reconcileScores(raw, { disclosureCeiling: 7 }).scores;
    expect(reconcileScores(once, { disclosureCeiling: 7 }).scores).toEqual(once);
  });
});

describe("applyCatchAllDisclosure", () => {
  const review = () => ({
    ingredientTransparency: {
      score: 4, label: "Strong formula transparency", fullInciAvailable: true, inciSource: "x", inciOrderCorrect: true,
      activePercentagesDisclosed: false, complexesExplained: true, preservativesVisible: true, fragranceDisclosed: false,
      phDisclosedWhereRelevant: false, usageWarningsClear: true, issues: [] as string[],
    },
  }) as unknown as ProductReview;

  it("records the gap and holds the 1-5 score to the ceiling", () => {
    const r = review();
    applyCatchAllDisclosure(r, ["Soap Base", ...named]);
    const t = r.ingredientTransparency;
    expect(t.score).toBe(2);
    expect(t.label).toBe("Basic label transparency");
    expect(t.fullInciAvailable).toBe(false);
    expect(t.complexesExplained).toBe(false);
    expect(t.issues).toEqual(['"Soap Base" is not an INCI name, so the ingredients inside it are not disclosed.']);
  });
  it("is idempotent", () => {
    const r = review();
    applyCatchAllDisclosure(r, ["Soap Base", ...named]);
    const once = JSON.stringify(r);
    applyCatchAllDisclosure(r, ["Soap Base", ...named]);
    expect(JSON.stringify(r)).toBe(once);
  });
  it("leaves a fully named list untouched", () => {
    const r = review();
    const before = JSON.stringify(r);
    applyCatchAllDisclosure(r, named);
    expect(JSON.stringify(r)).toBe(before);
  });
});
