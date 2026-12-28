import { describe, expect, it } from "vitest";
import type { CatalogueRow } from "@/lib/analysed-catalogue";
import { typeaheadMatches } from "@/lib/product-suggest";

const row = (slug: string, brand: string, name: string, rubricRev = "x1"): CatalogueRow => ({ slug, brand, name, rubricRev });

const ROWS: CatalogueRow[] = [
  row("cetaphil-gentle-skin-cleanser", "Cetaphil", "Gentle Skin Cleanser"),
  row("cetaphil-moisturising-cream", "Cetaphil", "Moisturising Cream"),
  row("dot-key-watermelon-sunscreen", "Dot & Key", "Watermelon Cooling Sunscreen SPF 50"),
  row("kiehls-ultra-facial-cream", "Kiehl's", "Ultra Facial Cream"),
  row("old-cleanser", "Cetaphil", "Old Cleanser", "old"),
];
const all = () => true;

describe("typeaheadMatches", () => {
  it("matches the start of brand and name words, as typed so far", () => {
    expect(typeaheadMatches(ROWS, "cetaphil gen", all).map((s) => s.slug)).toEqual(["cetaphil-gentle-skin-cleanser"]);
    expect(typeaheadMatches(ROWS, "watermel", all).map((s) => s.slug)).toEqual(["dot-key-watermelon-sunscreen"]);
  });

  it("reads & as and and drops apostrophes", () => {
    expect(typeaheadMatches(ROWS, "dot & key", all)).toHaveLength(1);
    expect(typeaheadMatches(ROWS, "kiehls ultra", all)).toHaveLength(1);
  });

  it("needs every typed word to match", () => {
    expect(typeaheadMatches(ROWS, "cetaphil sunscreen", all)).toEqual([]);
  });

  it("offers only what the rule allows, once each", () => {
    const current = (r: CatalogueRow) => r.rubricRev === "x1";
    expect(typeaheadMatches([...ROWS, ROWS[0]], "cetaphil", current).map((s) => s.slug)).toEqual(["cetaphil-moisturising-cream", "cetaphil-gentle-skin-cleanser"]);
  });

  it("ranks words typed in order above scattered ones", () => {
    const rows = [...ROWS, row("simple-cream-cleanser", "Simple", "Cream Cleanser")];
    expect(typeaheadMatches(rows, "cream", all)[0].slug).toBe("simple-cream-cleanser");
    expect(typeaheadMatches(rows, "facial cream", all)[0].slug).toBe("kiehls-ultra-facial-cream");
  });

  it("ignores one letter and links", () => {
    expect(typeaheadMatches(ROWS, "c", all)).toEqual([]);
    expect(typeaheadMatches(ROWS, "https://www.nykaa.com/cetaphil", all)).toEqual([]);
    expect(typeaheadMatches(ROWS, "nykaa.com/cetaphil-gentle", all)).toEqual([]);
  });

  it("finds a brand typed with other spaces, also while it is being typed", () => {
    const rows = [...ROWS, row("green", "SkinInspired", "The Green Sunscreen")];
    for (const q of ["skin inspired green", "skin insp", "Skin Inspired"]) expect(typeaheadMatches(rows, q, all).map((s) => s.slug), q).toEqual(["green"]);
    for (const q of ["dotkey water", "dot key water"]) expect(typeaheadMatches(rows, q, all), q).toHaveLength(1);
    expect(typeaheadMatches(rows, "skin inspire green", all)).toEqual([]); // only spaces may differ, never a letter
    expect(typeaheadMatches(rows, "skin inspired purple", all)).toEqual([]);
  });
});
