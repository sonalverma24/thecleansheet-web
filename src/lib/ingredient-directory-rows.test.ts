import { describe, expect, it } from "vitest";
import { ALL_INGREDIENTS } from "@/lib/ingredient-utils";
import { FLAG, flagsOf, hasFlag, statusWord, toDetail, toRow, type DirectoryIngredient } from "./ingredient-directory-rows";

const base = toDetail({ INCI_Name: "Test Oil", Concern_Level_TCS: "Low" });

describe("statusWord", () => {
  it("reads negations the way the directory always has", () => {
    expect(statusWord("Permitted; not restricted or prohibited")).toBe("Permitted");
    expect(statusWord("Not restricted or prohibited")).toBe("Not restricted or prohibited");
    expect(statusWord("Prohibited (Annex II)")).toBe("Banned");
    expect(statusWord("Restricted - Annex III")).toBe("Restricted");
    expect(statusWord("Permitted")).toBe("Permitted");
  });
  it("blank for nothing to show, the stored text otherwise", () => {
    expect(statusWord("")).toBe("");
    expect(statusWord("Not evaluated")).toBe("");
    expect(statusWord(undefined)).toBe("");
    expect(statusWord("Under review")).toBe("Under review");
  });
});

describe("flagsOf", () => {
  it("keeps the old tests: SVHC/Endocrine need yes, CMR/Allergen/Baby anything but none", () => {
    const d: DirectoryIngredient = { ...base, SVHC_Flag: "Yes", CMR_Flag: "Cat 2", Allergen_Flag: "None", Endocrine_Flag: "Suspected", Vegan: "Yes", Baby_Restriction: "Not for under 3s" };
    const f = flagsOf(d);
    expect(hasFlag(f, "SVHC")).toBe(true);
    expect(hasFlag(f, "CMR")).toBe(true);
    expect(hasFlag(f, "Allergen")).toBe(false);
    expect(hasFlag(f, "Endocrine")).toBe(false);
    expect(hasFlag(f, "Vegan")).toBe(true);
    expect(hasFlag(f, "Baby Caution")).toBe(true);
  });
  it("no flags on an empty record", () => expect(flagsOf(base)).toBe(0));
});

describe("toRow", () => {
  it("drops a chemical name equal to the INCI name and empty fields", () => {
    const row = toRow({ ...base, Chemical_Name: "Test Oil", EU_Status: "Not evaluated" });
    expect(row).toEqual({ n: "Test Oil", lvl: "Low", fl: 0 });
  });

  // The point of the change: every curated row must give the list the same answers as the full record did.
  it("matches the full record for every curated ingredient", () => {
    for (const ing of ALL_INGREDIENTS) {
      const d = toDetail(ing);
      const row = toRow(d);
      expect(row.n).toBe(d.INCI_Name);
      expect(row.lvl).toBe(d.Concern_Level_TCS);
      expect(row.c ?? d.INCI_Name).toBe(d.Chemical_Name || d.INCI_Name);
      expect(hasFlag(row.fl, "Vegan")).toBe(d.Vegan === "Yes");
      expect(row.eu ?? "").toBe(statusWord(d.EU_Status));
    }
  });

  it("is a fraction of the full record's size", () => {
    const full = JSON.stringify(ALL_INGREDIENTS.map(toDetail)).length;
    const rows = JSON.stringify(ALL_INGREDIENTS.map((i) => toRow(toDetail(i)))).length;
    expect(rows / full).toBeLessThan(0.3);
  });
});

it("flag bits are distinct", () => {
  const bits = Object.values(FLAG);
  expect(new Set(bits).size).toBe(bits.length);
  expect(bits.reduce((a, b) => a | b, 0)).toBe(bits.reduce((a, b) => a + b, 0));
});
