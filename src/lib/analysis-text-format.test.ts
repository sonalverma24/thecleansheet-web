import { describe, expect, it } from "vitest";
import type { ProductScorecard } from "@/data/brands/types";
import { editorialHtmlToText, formatAnalysisText } from "@/lib/analysis-text-format";

describe("public analysis text", () => {
  it("includes the canonical URL, claims and evidence caveats, ingredients and gaps", () => {
    const product = {
      productName: "Example lotion", brand: "Brand", analyzedAt: "2026-12-01",
      productType: "leave-on", summary: "An editorial review.",
      ingredients: [{ name: "Glycerin", note: "Humectant", flag: "ok" }],
      keyActives: [], claimsCheck: [{ claim: "24 hour hydration", decision: "Needs proof", evidenceStatus: "Missing", note: "Test not public." }],
      missingProof: ["Finished product test"], indiaContext: "",
    } as ProductScorecard;
    const text = formatAnalysisText(product, "https://thecleansheet.in/analysis/example", null);
    expect(text).toContain("URL: https://thecleansheet.in/analysis/example");
    expect(text).toContain("Glycerin");
    expect(text).toContain("24 hour hydration: Needs proof (Missing)");
    expect(text).toContain("not necessarily false");
    expect(text).toContain("Finished product test");
  });
  it("does not output executable markup in a static editorial extract", () => {
    expect(editorialHtmlToText("<h1>Review</h1><script>private()</script><p>Claim &amp; evidence</p>"))
      .toContain("Claim & evidence");
    expect(editorialHtmlToText("<script>private()</script><p>Public</p>")).not.toContain("private");
  });
});
