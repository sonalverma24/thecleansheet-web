import { describe, expect, it, vi } from "vitest";
vi.mock("./scrape", () => ({ fetchPageMarkdown: vi.fn() }));
import { fetchPageMarkdown } from "./scrape";
import { resolveINCI } from "./inci-fetch";
import { brandSaysFree, entriesDisagree, freeFromSubjects, isThirdPartyOrigin, mergeDoubts, withoutDoubted } from "./list-doubts";
import { withDoubtedClaimsSettled } from "./product-review-engine";
import type { ClaimAnalysis, ProductReview } from "./product-review-types";

/* Live case, 2026-12-01: Simple Hydrating Light Moisturizer. INKEE Decoder has five entries for it. The one whose title matched the search word for word is a 2020
   upload with Methylparaben, Propylparaben and Bronopol; the others list Phenoxyethanol and no parabens, and the brand says "no parabens". The page flagged the
   parabens and called the brand's claim false. */

const PARABEN_2020 = ["Aqua", "Glycerin", "Paraffinum Liquidum", "Cetyl Palmitate", "Panthenol", "Bisabolol", "Disodium EDTA", "Methylparaben", "Propylparaben", "2-Bromo-2-Nitropropane-1,3-Diol", "Mica", "Titanium Dioxide"];
const KIND_TO_SKIN = ["Aqua", "Glycerin", "Paraffinum Liquidum", "Dimethicone", "Cetyl Palmitate", "Panthenol", "Phenoxyethanol", "Caprylyl Glycol", "Bisabolol", "Disodium EDTA", "Allantoin"];

const productPage = (name: string, ingredients: string[]) =>
  `Title: ${name} ingredients (Explained)\n# [Simple](https://inkeedecoder.com/brands/simple)\n## Ingredients overview\n${ingredients.map((i) => `[${i}](https://inkeedecoder.com/ingredients/${i.toLowerCase().replace(/[^a-z0-9]+/g, "-")})`).join(", ")}`;

function decoder(entries: { name: string; slug: string; ingredients: string[] }[]) {
  vi.mocked(fetchPageMarkdown).mockImplementation(async (url: string) => {
    if (url.includes("/search?")) return entries.map((e) => `[${e.name}](https://inkeedecoder.com/products/${e.slug})`).join("\n");
    const e = entries.find((x) => url.endsWith(`/products/${x.slug}`));
    return e ? productPage(e.name, e.ingredients) : null;
  });
}

describe("resolveINCI reads the other entries for the same product", () => {
  it("an exact title match still brings its siblings, British spelling included", async () => {
    decoder([
      { name: "Simple Hydrating Light Moisturizer", slug: "simple-hydrating-light-moisturizer", ingredients: PARABEN_2020 },
      { name: "Simple Kind To Skin Hydrating Light Moisturiser", slug: "simple-kind-to-skin-hydrating-light-moisturiser", ingredients: KIND_TO_SKIN },
      { name: "Simple Daily Skin Detox Ultra Light Moisturiser", slug: "simple-daily-skin-detox-ultra-light-moisturiser", ingredients: ["Aqua", "Zinc PCA", "Glycerin", "Methylparaben"] },
    ]);
    const result = await resolveINCI("Simple Hydrating Light Moisturizer");
    expect(result.chosen?.slug).toBe("simple-hydrating-light-moisturizer");
    // Another product of the brand ("Daily Skin Detox") is not a sibling.
    expect(result.chosen?.siblings?.map((s) => s.source)).toEqual(["https://inkeedecoder.com/products/simple-kind-to-skin-hydrating-light-moisturiser"]);
    const doubts = entriesDisagree(result.chosen!.ingredients, result.chosen!.siblings!);
    expect(doubts.map((d) => d.ingredient)).toEqual(["Methylparaben", "Propylparaben", "2-Bromo-2-Nitropropane-1,3-Diol"]);
  });

  it("a product with one entry has no siblings and nothing is doubted", async () => {
    decoder([{ name: "Simple Hydrating Light Moisturizer", slug: "simple-hydrating-light-moisturizer", ingredients: PARABEN_2020 }]);
    const result = await resolveINCI("Simple Hydrating Light Moisturizer");
    expect(result.chosen?.siblings).toBeUndefined();
  });
});

describe("entriesDisagree", () => {
  it("only ingredients we would flag are compared", () => {
    const doubts = entriesDisagree(["Aqua", "Mica", "Parfum", "Glycerin"], [{ source: "x", ingredients: ["Aqua", "Glycerin", "Niacinamide"] }]);
    expect(doubts.map((d) => d.ingredient)).toEqual(["Parfum"]);
  });

  it("agreeing entries raise nothing, whatever the spelling or a trailing note", () => {
    expect(entriesDisagree(["Aqua", "Glycerin", "Methylparaben", "Ethylhexyl Methoxycinnamate"], [{ source: "x", ingredients: ["aqua", "glycerin", "*methylparaben", "Ethylhexyl Methoxycinnamate (7.5%)"] }])).toEqual([]);
  });

  it("a sibling with fewer than three names is no evidence", () => {
    expect(entriesDisagree(["Aqua", "Glycerin", "Methylparaben"], [{ source: "x", ingredients: ["Aqua", "Glycerin"] }])).toEqual([]);
  });

  it("the Dot & Key Watermelon case: older UV filters another entry does not list", () => {
    const doubts = entriesDisagree(["Aqua", "Benzophenone-3", "Ethylhexyl Methoxycinnamate", "Titanium Dioxide"], [{ source: "x", ingredients: ["Aqua", "Bis-Ethylhexyloxyphenol Methoxyphenyl Triazine", "Titanium Dioxide"] }]);
    expect(doubts.map((d) => d.ingredient)).toEqual(["Benzophenone-3", "Ethylhexyl Methoxycinnamate"]);
  });
});

describe("what the brand says the product is free of", () => {
  it.each([
    ["Qurez Mattifying Tinted Sunscreen SPF 50 PA++++ Oxybenzone & Omc Free - Hybrid", ["oxybenzone", "octinoxate (OMC)"]],
    ["No parabens", ["parabens"]],
    ["Paraben-free and fragrance-free", ["parabens", "fragrance"]],
    ["Free from parabens, fragrance and alcohol", ["parabens", "fragrance", "alcohol"]],
    ["Contains no artificial perfume or colour", ["fragrance"]],
    ["No harsh chemicals that can upset your skin", []],
    ["Oil-free, non-comedogenic", []],
  ])("%s", (text, labels) => {
    expect(freeFromSubjects(text).map((s) => s.label)).toEqual(labels);
  });

  it("the Qurez case: the name says OMC free, the third-party list names it", () => {
    const doubts = brandSaysFree(["Aqua", "Ethylhexyl Methoxycinnamate", "Titanium Dioxide"], ["Qurez Mattifying Tinted Sunscreen SPF 50 PA++++ Oxybenzone & Omc Free - Hybrid"]);
    expect(doubts.map((d) => [d.ingredient, d.reason])).toEqual([["Ethylhexyl Methoxycinnamate", "brand-says-free"]]);
  });

  it("the Simple case without any sibling: the brand's 'no parabens' claim doubts the list's parabens", () => {
    expect(brandSaysFree(PARABEN_2020, ["No parabens"]).map((d) => d.ingredient)).toEqual(["Methylparaben", "Propylparaben"]);
  });
});

describe("holding doubted ingredients back", () => {
  it("one doubt per ingredient, and the list loses only those", () => {
    const doubts = mergeDoubts(entriesDisagree(PARABEN_2020, [{ source: "x", ingredients: KIND_TO_SKIN }]), brandSaysFree(PARABEN_2020, ["No parabens"]));
    expect(doubts.map((d) => d.ingredient)).toEqual(["Methylparaben", "Propylparaben", "2-Bromo-2-Nitropropane-1,3-Diol"]);
    expect(withoutDoubted(PARABEN_2020, doubts)).toEqual(PARABEN_2020.filter((n) => !/paraben|bromo/i.test(n)));
  });

  it("the brand's own page and the owner's typed list are never doubted", () => {
    expect(isThirdPartyOrigin("brand-page")).toBe(false);
    expect(isThirdPartyOrigin("owner-supplied")).toBe(false);
    expect(isThirdPartyOrigin("decoder")).toBe(true);
    expect(isThirdPartyOrigin("nykaa")).toBe(true);
    expect(isThirdPartyOrigin(undefined)).toBe(true);
  });
});

describe("a free-from claim a doubted ingredient seemed to break", () => {
  const claim = (text: string, riskLevel: ClaimAnalysis["riskLevel"], asciConcern = false): ClaimAnalysis => ({
    text, source: "Brand Website", types: ["free-from"], primaryType: "free-from", riskLevel, evidenceLevel: 2, evidenceNote: "The list names it.",
    absoluteLanguage: false, asciConcern, asciNote: asciConcern ? "False claim" : null, drugBoundaryRisk: false, drugBoundaryNote: null,
  });

  it("the Simple claim: 'No parabens' red flag becomes needs proof with no ASCI concern; other claims are unchanged", () => {
    const review = { claimMap: [claim("No parabens", "red-flag", true), claim("Contains no artificial perfume", "low"), claim("Hydrates for 12 hours", "red-flag")] } as unknown as ProductReview;
    const doubts = brandSaysFree(PARABEN_2020, ["No parabens"]);
    const out = withDoubtedClaimsSettled(review, doubts).claimMap;
    expect(out[0]).toMatchObject({ riskLevel: "medium", asciConcern: false, asciNote: null, inciFlagVoided: true });
    expect(out[0].evidenceNote).toMatch(/not confirmed/);
    expect(out[1]).toEqual(review.claimMap[1]);
    expect(out[2]).toEqual(review.claimMap[2]);
  });
});
