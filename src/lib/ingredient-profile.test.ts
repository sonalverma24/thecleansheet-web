import { describe, expect, it } from "vitest";
import { ALL_INGREDIENTS, concernColor, type Ingredient } from "@/lib/ingredient-utils";
import { discoveredToIngredient } from "@/lib/ingredient-directory";
import { AUTOMATED_NOTE, buildIngredientProfile, isNothingRecorded, productsSentence } from "./ingredient-profile";

const row = (name: string): Ingredient => {
  const r = ALL_INGREDIENTS.find((i) => i.INCI_Name === name);
  if (!r) throw new Error(`no row ${name}`);
  return r;
};
const faq = (ing: Ingredient, q: RegExp) => buildIngredientProfile(ing).faqs.find((f) => q.test(f.q))?.a ?? "";
const allText = (ing: Ingredient) => {
  const p = buildIngredientProfile(ing);
  return [
    ...p.whatItIs.lead, ...p.whatItIs.facts.map((f) => f.text), ...p.safety.lead, ...p.safety.hazards.map((f) => f.text),
    ...p.takeCare.map((f) => f.text), ...p.rules.rows.flatMap((r) => [r.status, r.limit]), ...p.rules.notes,
    ...p.faqs.flatMap((f) => [f.q, f.a]), ...p.sources.refs, p.sources.notes,
  ].join(" ");
};

describe("the concern level is quoted, never mapped to another level", () => {
  it("does not call Petrolatum or Lanolin high concern (the old FAQ did)", () => {
    expect(faq(row("Petrolatum"), /bad for skin/)).toMatch(/^Our concern level for Petrolatum is Low \(highly refined\)\./);
    expect(faq(row("Lanolin"), /bad for skin/)).toMatch(/is Low-Medium\./);
  });

  it("no row's page says High unless its stored level does", () => {
    for (const ing of ALL_INGREDIENTS) {
      if (/high/i.test(ing.Concern_Level_TCS)) continue;
      const p = buildIngredientProfile(ing);
      const level = (t: string) => t.replace(ing.INCI_Name, "").split(".")[0];
      expect(level(p.safety.lead[0]), ing.INCI_Name).not.toMatch(/\bhigh\b/i);
      expect(level(p.faqs[0].a), ing.INCI_Name).not.toMatch(/\bhigh\b/i);
    }
  });

  it("an N/A level says we have not given one", () => {
    const na = ALL_INGREDIENTS.find((i) => i.Concern_Level_TCS === "N/A");
    if (na) expect(buildIngredientProfile(na).safety.lead[0]).toMatch(/have not given/);
  });

  it("colours free-text levels by the level they name", () => {
    expect(concernColor("Low-Medium").dot).toBe("bg-amber-500");
    expect(concernColor("Low (highly refined)").dot).toBe("bg-green-500");
    expect(concernColor("Low (FCF); High phototoxicity (expressed)").dot).toBe("bg-ink-400");
    expect(concernColor("Low").label).toBe("Low Concern");
  });
});

describe("a stored 'nothing found' is not a flag", () => {
  it.each(["", "No", "None", "None identified", "None identified in source checked", "Not classified by IARC in source checked", "N/A", "0.00"])(
    "%s records nothing", (v) => expect(isNothingRecorded(v)).toBe(true),
  );
  it.each(["Yes", "Yes - EU Annex III fragrance allergen", "Low", "Group 2B", "None for leaf extract; seed extracts proposed CMR2 by ECHA (Repr. 2 suspected reprotoxic)", "Composition-dependent; may contain reprotoxic D4"])(
    "%s records a finding", (v) => expect(isNothingRecorded(v)).toBe(false),
  );
});

describe("the sample pages Search Console listed as crawled, not indexed", () => {
  const samples = ["Glycerin", "Hyaluronic Acid", "Petrolatum", "Lanolin", "Ubiquinone", "CI 77000", "Polysorbate 20"];

  it.each(samples)("%s answers the searched questions from its own fields", (name) => {
    const ing = row(name);
    const p = buildIngredientProfile(ing);
    const qs = p.faqs.map((f) => f.q).join(" | ");
    expect(qs).toMatch(/bad for skin/);
    expect(qs).toMatch(/cause cancer/);
    expect(qs).toMatch(/pregnancy/);
    expect(qs).toMatch(/allowed in India/);
    // Each row's own safety note and sources are on its page.
    expect(allText(ing)).toContain(ing.Key_Safety_Notes.trim().replace(/[.]$/, ""));
    for (const ref of ing.Source_Reference.split(";").map((s) => s.trim()).filter(Boolean)) expect(p.sources.refs).toContain(ref);
    expect(allText(ing).split(/\s+/).length, name).toBeGreaterThan(300);
  });

  it("Polysorbate 20's cancer answer carries its stored 1,4-dioxane note", () => {
    expect(faq(row("Polysorbate 20"), /cause cancer/)).toMatch(/1,4-dioxane/);
  });

  it("Lanolin says it is not vegan, from its origin field", () => {
    expect(faq(row("Lanolin"), /vegan/)).toBe("No, our record lists Lanolin as not vegan (origin: animal (sheep wool)).");
  });

  it("CI 77000 shows no hazard as a finding (all its flags are 'No')", () => {
    const p = buildIngredientProfile(row("CI 77000"));
    expect(p.safety.hazards.every((h) => /none recorded|not classified/i.test(h.text))).toBe(true);
    expect(p.takeCare.find((f) => f.label === "How it may be used")?.text).toMatch(/External use only/);
  });
});

describe("no sentence without a stored value", () => {
  it("never prints an empty or 'undefined' value, for any row", () => {
    for (const ing of ALL_INGREDIENTS) {
      const t = allText(ing);
      expect(t, ing.INCI_Name).not.toMatch(/undefined|null|: \.|:\s*$/);
      for (const f of buildIngredientProfile(ing).faqs) expect(f.a.trim(), `${ing.INCI_Name}: ${f.q}`).not.toBe("");
    }
  });

  it("does not use the old invented fallbacks", () => {
    for (const ing of ALL_INGREDIENTS) {
      expect(allText(ing), ing.INCI_Name).not.toMatch(/generally considered safe for cosmetic use at typical concentrations|We recommend avoiding/);
    }
  });
});

describe("a discovered (automated) profile", () => {
  const ing = discoveredToIngredient({
    inci_name: "Lanolin Alcohol", slug: "lanolin-alcohol", common_names: null, function: "Emollient, Moisturizer",
    description: "A purified mixture of sterols from lanolin.", concern_level: "medium",
    why_used: "Moisturises and forms a barrier.", why_matters: "People with wool allergies should be aware.",
    regulatory_note: "Permitted in the EU.",
  });

  it("shows its stored text, always labelled as automated", () => {
    const p = buildIngredientProfile(ing);
    expect(p.automated).toBe(true);
    expect(p.whatItIs.lead).toEqual(["A purified mixture of sterols from lanolin.", "Moisturises and forms a barrier."]);
    expect(faq(ing, /bad for skin/)).toBe(`Our concern level for Lanolin Alcohol is Medium. People with wool allergies should be aware. (${AUTOMATED_NOTE})`);
    expect(faq(ing, /What is/)).toContain(AUTOMATED_NOTE);
  });

  it("does not present the model's regulatory note as a source", () => {
    const p = buildIngredientProfile(ing);
    expect(p.sources.refs).toEqual([]);
    expect(p.rules.notes).toEqual(["Permitted in the EU."]);
  });

  it("a stub (not yet enriched) carries no automated text", () => {
    const stub = discoveredToIngredient({ inci_name: "X", slug: "x", common_names: null, function: null, description: null, concern_level: null, why_used: null, why_matters: null, regulatory_note: null });
    expect(stub.Profile_Origin).toBeUndefined();
  });
});

describe("the products line", () => {
  it("counts ratings and top-five places", () => {
    expect(productsSentence("Glycerin", { total: 4, green: 1, yellow: 2, red: 0, grey: 1, topFive: 3 })).toBe(
      "We found Glycerin in the ingredient lists of 4 products we have analysed: 1 rated Green, 2 Yellow and 1 not yet rated (Grey). In 3 of them it is one of the first five ingredients listed.",
    );
    expect(productsSentence("X", { total: 1, green: 0, yellow: 1, red: 0, grey: 0, topFive: 1 })).toBe(
      "We found X in the ingredient lists of 1 product we have analysed: 1 Yellow. In that product it is one of the first five ingredients listed.",
    );
    expect(productsSentence("X", { total: 0, green: 0, yellow: 0, red: 0, grey: 0, topFive: 0 })).toBeNull();
  });
});
