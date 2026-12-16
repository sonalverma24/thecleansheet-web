import { describe, expect, it } from "vitest";
import { missingProofLine } from "@/lib/review-to-scorecard";

describe("missingProofLine (the Gaps line for a claim that needs proof)", () => {
  it("asks a 'free from' claim for the brand's exclusion list, not a finished-product test", () => {
    expect(missingProofLine("Free from 2000+ harsh chemicals.")).toBe(
      `The brand's list of what "Free from 2000+ harsh chemicals" excludes, so it can be checked against the ingredient list`,
    );
    for (const claim of ["Paraben-free", "No harsh sulphates!", "Made without silicones", "Zero added fragrance"]) {
      expect(missingProofLine(claim)).toMatch(/^The brand's list of what /);
    }
  });

  it("keeps finished-product evidence for performance claims", () => {
    expect(missingProofLine("Cinnamon Bark Extract controls excess oil")).toBe(
      `Finished-product evidence for "Cinnamon Bark Extract controls excess oil"`,
    );
  });

  it("does not read a sentence that only mentions an exclusion as a 'free from' claim", () => {
    expect(missingProofLine("Only Zinc oxide and no hidden chemical filters in a silicon-based gel")).toMatch(/^Finished-product evidence for /);
  });

  it("leaves a 'free from' sentence over 90 characters to the old wording (isExclusionStatement does not read long sentences)", () => {
    expect(missingProofLine(`Free from ${"a".repeat(100)}`)).toMatch(/^Finished-product evidence for .*…"$/);
  });
});
