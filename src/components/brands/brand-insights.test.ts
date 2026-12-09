import { describe, expect, it } from "vitest";
import { brandInsights } from "./brand-insights";
import { sortBrands } from "./brand-directory-shared";
import { portfolioFromCounts } from "@/lib/brand-directory";

const brand = (name: string, green: number, yellow: number, red: number, unrated = 0) => {
  const counts = { green, yellow, red, unrated };
  const { standing, leadingColor, ratedCount } = portfolioFromCounts(counts);
  return {
    slug: name.toLowerCase(), name, description: null, founded: null, logoUrl: null, countryOfOrigin: null,
    indiaPresence: null, globalPresence: null, counts, ratedCount, standing, leadingColor,
  };
};

describe("the insight cards on /brands", () => {
  it("names the only Mostly Green and Mostly Red brand, and the most analysed", () => {
    const list = [brand("Aqua", 2, 1, 0), brand("Garn", 0, 1, 2), brand("Dot", 0, 6, 2), brand("Solo", 1, 0, 0)];
    expect(brandInsights(list).map((i) => [i.label, i.name, i.detail])).toEqual([
      ["Only Mostly Green brand", "Aqua", "2 of 3 rated products green"],
      ["Only Mostly Red brand", "Garn", "2 of 3 rated products red"],
      ["Most analysed", "Dot", "8 products, 6 yellow, 2 red"],
    ]);
  });

  it("does not say 'only' when several brands share the standing, and leaves out a card nothing supports", () => {
    const list = [brand("A", 3, 0, 0), brand("B", 4, 1, 0), brand("C", 1, 0, 0)];
    const cards = brandInsights(list);
    expect(cards[0]).toMatchObject({ label: "Mostly Green · 1 of 2 brands", name: "B" });
    expect(cards.some((c) => /Red/.test(c.label))).toBe(false);
  });

  it("shows nothing with no brands", () => {
    expect(brandInsights([])).toEqual([]);
  });
});

describe("sorting greenest first", () => {
  it("puts the highest share of green rated products first, then the most products", () => {
    const list = [brand("Half", 1, 1, 0), brand("All", 1, 0, 0), brand("None", 0, 3, 0), brand("AllBig", 3, 0, 0, 1)];
    expect(sortBrands(list, "green").map((b) => b.name)).toEqual(["AllBig", "All", "Half", "None"]);
  });
});
