import { describe, expect, it } from "vitest";
import { countsText, indexLetter, searchBrands } from "./brand-directory-shared";

const brand = (name: string, products = 1, extra: { description?: string; countryOfOrigin?: string } = {}) => ({
  name, description: extra.description ?? null, countryOfOrigin: extra.countryOfOrigin ?? null,
  counts: { green: 0, yellow: products, red: 0, unrated: 0 }, ratedCount: products,
});
const list = [
  brand("L'Oréal Paris"), brand("Re'equil", 8), brand("The Derma Co", 6, { countryOfOrigin: "India" }), brand("Dermatica"), brand("Proven Honest Derma"),
  brand("Dr. Sheth's", 2), brand("Plum", 8), brand("Estée Lauder"), brand("3TENX"),
];
const find = (q: string) => searchBrands(list, q).map((b) => b.name);

describe("searching brands", () => {
  it("ignores accents, apostrophes, spaces and case", () => {
    expect(find("loreal")).toEqual(["L'Oréal Paris"]);
    expect(find("REEQUIL")).toEqual(["Re'equil"]);
    expect(find("dr sheths")).toEqual(["Dr. Sheth's"]);
    expect(find("estee")).toEqual(["Estée Lauder"]);
    expect(find("dermaco")).toEqual(["The Derma Co"]);
  });

  it("puts names that start with the search first, then a word that does, most products first", () => {
    expect(find("derma")).toEqual(["Dermatica", "The Derma Co", "Proven Honest Derma"]);
  });

  it("still finds a brand by its country", () => {
    expect(find("india")).toEqual(["The Derma Co"]);
  });

  it("finds every brand for an empty search, and none for one it cannot read", () => {
    expect(find("  ")).toHaveLength(list.length);
    expect(find("प्लम")).toEqual([]);
    expect(find("zzz")).toEqual([]);
  });
});

describe("the words and letters beside a brand", () => {
  it("leaves out colours a brand has none of", () => {
    expect(countsText({ green: 5, yellow: 6, red: 0, unrated: 0 })).toBe("5 green · 6 yellow");
    expect(countsText({ green: 0, yellow: 1, red: 0, unrated: 5 })).toBe("1 yellow · 5 not rated");
  });

  it("files a brand under its first letter, and numbers together", () => {
    expect(indexLetter("Estée Lauder")).toBe("E");
    expect(indexLetter("3TENX")).toBe("0-9");
  });
});
