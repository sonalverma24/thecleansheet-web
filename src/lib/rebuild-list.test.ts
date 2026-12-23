import { describe, expect, it } from "vitest";
import { buildRebuildPlan, estimateCost, queryFromSlug, tokensFromChars, type CostInputs } from "@/lib/rebuild-list";

const base = { backupSlugs: [] as string[], searches: [], census: [], candidates: [], retracted: new Set<string>(), expectedRows: 0 };

describe("buildRebuildPlan", () => {
  it("lists every named slug that the backup cannot restore, and counts the backup separately", () => {
    const plan = buildRebuildPlan({
      ...base, expectedRows: 10,
      backupSlugs: ["b1", "b2"],
      searches: [{ product_slug: "s1", query: "Brand One Serum", created_at: "2026-09-01T00:00:00Z" }, { product_slug: "b1", query: "x" }],
      census: [{ slug: "c1", standing: "Good Standing" }, { slug: "b2", standing: "Room to Improve" }],
    });
    expect(plan.items.map((i) => i.slug)).toEqual(["c1", "s1"]);
    expect(plan.restorableFromBackup).toBe(2);
    expect(plan.knownTotal).toBe(4);
    expect(plan.unknownRemainder).toBe(10 - 4);
  });

  it("prefers the stored product name, then the newest search, then the slug, and marks which it used", () => {
    const plan = buildRebuildPlan({
      ...base,
      searches: [
        { product_slug: "has-name", query: "typed text", created_at: "2026-09-01T00:00:00Z" },
        { product_slug: "has-search", query: "old text", created_at: "2026-08-01T00:00:00Z" },
        { product_slug: "has-search", query: "new text", created_at: "2026-09-05T00:00:00Z" },
        { product_slug: "has-search", query: "new text", created_at: "2026-09-06T00:00:00Z" },
      ],
      census: [{ slug: "only-slug-here" }],
      candidates: [{ slug: "has-name", brand: "Plum", productName: "Candy Melts Lip Balm" }],
    });
    const by = Object.fromEntries(plan.items.map((i) => [i.slug, i]));
    expect(by["has-name"]).toMatchObject({ query: "Plum Candy Melts Lip Balm", queryFrom: "name", otherQueries: ["typed text"] });
    expect(by["has-search"]).toMatchObject({ query: "new text", queryFrom: "search", otherQueries: ["old text"], searches: 3, lastSearched: "2026-09-06T00:00:00Z" });
    expect(by["only-slug-here"]).toMatchObject({ query: "only slug here", queryFrom: "slug", searches: 0, lastSearched: null });
    expect(plan.queryFromCounts).toEqual({ name: 1, search: 1, slug: 1 });
  });

  it("does not repeat the brand when the product name already starts with it", () => {
    const plan = buildRebuildPlan({ ...base, candidates: [{ slug: "x", brand: "Cetaphil", productName: "Cetaphil Gentle Skin Cleanser" }] });
    expect(plan.items[0].query).toBe("Cetaphil Gentle Skin Cleanser");
  });

  it("keeps the census standing so a rebuild can be compared with it, and records every source", () => {
    const plan = buildRebuildPlan({
      ...base,
      searches: [{ product_slug: "a", query: "q" }],
      census: [{ slug: "a", standing: "Not Recommended" }],
    });
    expect(plan.items[0].previousStanding).toBe("Not Recommended");
    expect(plan.items[0].knownFrom).toEqual(["census", "search"]);
  });

  it("leaves retracted slugs out and says how many it dropped", () => {
    const plan = buildRebuildPlan({ ...base, retracted: new Set(["gone"]), census: [{ slug: "gone" }, { slug: "kept" }] });
    expect(plan.items.map((i) => i.slug)).toEqual(["kept"]);
    expect(plan.excludedRetracted).toBe(1);
  });

  it("counts a retracted slug as a row that existed, so it does not inflate the unknown remainder", () => {
    const plan = buildRebuildPlan({ ...base, expectedRows: 5, backupSlugs: ["b1"], retracted: new Set(["r1", "b1"]), census: [{ slug: "r1" }, { slug: "k1" }, { slug: "b1" }] });
    // 5 expected: b1 (backup, also retracted), k1 (known), r1 (retracted, outside the backup) -> 2 named + 1 retracted = 3 accounted for
    expect(plan.unknownRemainder).toBe(2);
    expect(plan.excludedRetracted).toBe(2);
  });

  it("ignores searches that never produced a slug and never reports a negative remainder", () => {
    const plan = buildRebuildPlan({ ...base, expectedRows: 1, searches: [{ product_slug: null, query: "no product" }, { product_slug: "a" }, { product_slug: "b" }] });
    expect(plan.items.map((i) => i.slug)).toEqual(["a", "b"]);
    expect(plan.unknownRemainder).toBe(0);
  });

  it("does not invent a date for a search with an unreadable one", () => {
    const plan = buildRebuildPlan({ ...base, searches: [{ product_slug: "a", query: "q", created_at: "garbage" }] });
    expect(plan.items[0].lastSearched).toBeNull();
  });

  it("builds a readable query from a slug", () => {
    expect(queryFromSlug("be-minimalist--salicylic-acid-2")).toBe("be minimalist salicylic acid 2");
  });
});

describe("estimateCost", () => {
  const rates = { inputPerM: 0.3, outputPerM: 2.5, groundedPer1000: 35, groundedFreePerDay: 1500, firecrawlPerCredit: { low: 0.001, high: 0.0032 } };
  const sc = (over = {}) => ({ calls: 1, extraInputTokens: 0, thinkingTokens: 0, firecrawlCredits: 0, firecrawlPerCredit: 0.001, groundingBilled: false, ...over });
  const inputs = (over: Partial<CostInputs> = {}): CostInputs => ({
    reviews: 100, systemPromptTokens: 10000, outputTokens: 5000, rates,
    scenarios: { low: sc(), typical: sc({ calls: 2 }), high: sc({ calls: 3, groundingBilled: true }) }, ...over,
  });

  it("prices tokens per million, input and output separately", () => {
    const c = estimateCost(inputs());
    // 100 calls: input 100*10000=1,000,000 tokens -> $0.30; output 100*5000=500,000 -> $1.25
    expect(c.low.tokensUsd).toBeCloseTo(1.55, 6);
    expect(c.low.geminiCalls).toBe(100);
    expect(c.low.perReviewUsd).toBeCloseTo(0.0155, 6);
  });

  it("bills thinking tokens as output and counts retries as extra calls", () => {
    const c = estimateCost(inputs({ scenarios: { low: sc({ thinkingTokens: 2000 }), typical: sc({ calls: 2 }), high: sc() } }));
    // low: output 100*(5000+2000)=700,000 -> $1.75, input $0.30
    expect(c.low.tokensUsd).toBeCloseTo(2.05, 6);
    expect(c.typical.geminiCalls).toBe(200);
  });

  it("charges grounding only beyond the free allowance, and only when the scenario says billed", () => {
    const c = estimateCost(inputs({ reviews: 1000, scenarios: { low: sc(), typical: sc({ groundingBilled: true }), high: sc({ calls: 3, groundingBilled: true }) } }));
    expect(c.low.groundingUsd).toBe(0);
    expect(c.typical.groundingUsd).toBe(0); // 1000 prompts is inside the 1500 free
    expect(c.high.groundingUsd).toBeCloseTo(((3000 - 1500) / 1000) * 35, 6);
  });

  it("also reports what grounding would cost with no free allowance, per call", () => {
    const c = estimateCost(inputs({ reviews: 1000, scenarios: { low: sc(), typical: sc({ calls: 2 }), high: sc() } }));
    expect(c.low.groundingUsd).toBe(0);
    expect(c.low.groundingNoAllowanceUsd).toBeCloseTo(35, 6);
    expect(c.typical.groundingNoAllowanceUsd).toBeCloseTo(70, 6);
  });

  it("prices Firecrawl by credit at the scenario's rate", () => {
    const c = estimateCost(inputs({ scenarios: { low: sc(), typical: sc({ firecrawlCredits: 3.5 }), high: sc({ firecrawlCredits: 12, firecrawlPerCredit: 0.0032 }) } }));
    expect(c.typical.firecrawlCredits).toBe(350);
    expect(c.typical.firecrawlUsd).toBeCloseTo(0.35, 6);
    expect(c.high.firecrawlUsd).toBeCloseTo(1200 * 0.0032, 6);
  });

  it("orders low <= typical <= high for ordered scenarios and handles zero reviews", () => {
    const c = estimateCost(inputs({ scenarios: { low: sc(), typical: sc({ calls: 2, firecrawlCredits: 3 }), high: sc({ calls: 3, firecrawlCredits: 12, groundingBilled: true }) } }));
    expect(c.low.totalUsd).toBeLessThanOrEqual(c.typical.totalUsd);
    expect(c.typical.totalUsd).toBeLessThanOrEqual(c.high.totalUsd);
    expect(estimateCost(inputs({ reviews: 0 })).low.perReviewUsd).toBe(0);
  });

  it("converts characters to tokens at four per token", () => {
    expect(tokensFromChars(22000)).toBe(5500);
  });
});
