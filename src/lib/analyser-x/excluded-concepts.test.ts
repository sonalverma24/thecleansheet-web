/* Which ingredients a claim excludes (claimflags.ts, excludedConcepts). Be Minimalist's Salicylic Acid + LHA 2% Cleanser was shown "Not publicly supported"
   because its claim says it contains salicylic acid and works "without drying out the skin" (2026-12-09). */
import { describe, expect, it } from "vitest";
import { contradictions, excludedConcepts } from "./claimflags";

const names = (t: string) => excludedConcepts(t).map((c) => c.name);
const MINIMALIST = "A daily, gentle exfoliating, face cleanser. It contains Salicylic Acid in 2 forms, which in combination provide deep cleaning, pore decongestion & sebum reduction without drying out the skin.";

describe("excludedConcepts", () => {
  it("a claim that says it contains an ingredient does not exclude it, whatever else says 'without'", () => {
    expect(names(MINIMALIST)).toEqual([]);
    expect(contradictions(MINIMALIST, ["Aqua", "Salicylic Acid", "Capryloyl Salicylic Acid"])).toEqual([]);
    expect(names("Niacinamide brightens skin with no irritation")).toEqual([]);
    expect(names("No white cast, contains zinc oxide")).toEqual([]);
    expect(names("Vitamin E fights free radicals")).toEqual([]);
  });

  it("still reads every real exclusion", () => {
    for (const t of ["Paraben-free", "Free from parabens", "Paraben free formula", "Made without parabens", "No parabens"]) expect(names(t).length, t).toBe(1);
    expect(names("Free from parabens, sulfates and silicones").length).toBe(3);
    expect(names("Sulphate and paraben free").length).toBe(2);
    expect(contradictions("Paraben-free", ["Aqua", "Methylparaben"]).map((c) => c.ingredient)).toEqual(["Methylparaben"]);
  });

  it("an exclusion and a 'contains' in one claim: only the excluded one counts", () => {
    const got = names("Contains niacinamide. Free from parabens");
    expect(got.length).toBe(1);
    expect(contradictions("Contains niacinamide. Free from parabens", ["Aqua", "Niacinamide"])).toEqual([]);
  });
});
