import { describe, expect, it } from "vitest";
import { editDistance, nameChecksFor } from "@/lib/inci-name-check";

/* Every case below is a name printed on a product we analysed (stored analyses, 2026-12-01 and 2026-10-30 exports), or on Plum's own page. */
const one = (name: string) => nameChecksFor([name])[0];

describe("nameChecksFor: names it questions", () => {
  it("catches a typing slip in one word and names the word (Plum's own page prints Spinsosa)", () => {
    const c = one("Argania Spinsosa (Argan) Oil");
    expect(c.kind).toBe("spelling");
    expect(c.detail).toBe('Possibly a misspelling: "Spinsosa" may be "Spinosa".');
  });

  it.each([
    ["Sodium Beznoate", "Sodium Benzoate"],
    ["Phenoxythanol", "Phenoxyethanol"],
    ["Phenoxyethano", "Phenoxyethanol"],
    ["Sodium Lauryl Sarcosinate", "Sodium Lauroyl Sarcosinate"],
    ["Sodium Cocyl Isethionate", "Sodium Cocoyl Isethionate"],
  ])("questions %s as possibly %s", (name, meant) => {
    expect(one(name)).toMatchObject({ kind: "spelling", detail: `Possibly a misspelling of ${meant}.` });
  });

  it("names an older ceramide name's current INCI name", () => {
    expect(one("Ceramide 3")).toMatchObject({ kind: "old-name", detail: "An older name. The current INCI name is Ceramide NP." });
    expect(one("Ceramide 6 II").detail).toContain("Ceramide AP");
  });

  it("explains an everyday or reversed name without picking one answer", () => {
    expect(one("Vitamin E")).toMatchObject({ kind: "shorthand" });
    expect(one("Vitamin E").detail).toContain("the label does not say which");
    expect(one("Edta Disodium").detail).toContain("Disodium EDTA");
  });

  it("names a common label mistake as such", () => {
    expect(one("Tocopherol Acetate").detail).toBe("A common label name for Tocopheryl Acetate, the INCI name.");
  });

  it("keeps each check on its own row index and never changes the list", () => {
    const list = ["Aqua", "Glycerin", "Sodium Beznoate", "Ceramide 3"];
    const before = [...list];
    expect(nameChecksFor(list).map((c) => [c.index, c.name])).toEqual([[2, "Sodium Beznoate"], [3, "Ceramide 3"]]);
    expect(list).toEqual(before);
  });
});

describe("nameChecksFor: names it leaves alone", () => {
  it.each([
    // Real substances one letter from a reference name.
    "Linolenic Acid", "Ethyl Linolenate", "Ethylresorcinol", "PPG-12 Dimethicone", "Citrus Limon (Lemon) Peel Oil", "Magnesium Nitrate", "Sodium Nitrate",
    "Simethicone", "Ceramide EOS", "Polyglycerol", "Sodium Sulfated Hyaluronate",
    // Accepted spellings, spacing and hyphens.
    "Glycerine", "Aluminium Starch Octenylsuccinate", "Liquorice Extract", "Methyl Paraben", "Hydroxyethyl Cellulose", "C12-C15 Alkyl Benzoate",
    "Bisethylhexyloxyphenol Methoxyphenyl Triazine", "VitisVinifera Seed Oil (Grape Seed Oil)*",
    // Slash names, kept whole: not read as their first part.
    "Glyceryl Acrylate/Acrylic Acid Copolymer", "Propylene Glycol Dicaprylate/Dicaprate",
    // Blends declared with "(and)" or "&".
    "Cetearyl Olivate (and) Sorbitan Olivate", "Phenoxyethanol & Ethylhexylglycerin",
    // Names the reference holds.
    "Aqua", "Niacinamide", "Glycerin",
  ])("does not question %s", (name) => {
    expect(nameChecksFor([name])).toEqual([]);
  });
});

describe("editDistance", () => {
  it("counts an added, dropped or swapped letter as one slip and a replaced letter as two", () => {
    expect(editDistance("spinsosa", "spinosa")).toBe(1);
    expect(editDistance("beznoate", "benzoate")).toBe(1);
    expect(editDistance("nitrate", "citrate")).toBe(2);
  });
});
