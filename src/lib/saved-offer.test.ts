import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrandCatalogue } from "@/lib/analysed-catalogue";

/* A shopper's search that fits analyses we hold is offered them before a new analysis is made (owner, 2026-12-25: "why are we not able to pull up old analysed product").
   The rows are the two the repository held for SkinInspired's green sunscreen that day. Nothing here may reach a model, a lookup or the database. */
const h = vi.hoisted(() => ({ catalogue: { value: { tableBrands: [], rows: [] } as unknown as BrandCatalogue }, resolve: vi.fn() }));
class Reached extends Error {}
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => { throw new Error("no database in this test"); } }));
vi.mock("@/lib/analysed-catalogue", async (orig) => ({ ...(await orig<typeof import("@/lib/analysed-catalogue")>()), getBrandCatalogue: async () => h.catalogue.value }));
vi.mock("@/lib/inci-fetch", async (orig) => ({ ...(await orig<typeof import("@/lib/inci-fetch")>()), resolveINCI: h.resolve }));

import { runProductReview } from "@/lib/product-review-engine";

const row = (slug: string, name: string, brand = "SkinInspired", rubricRev = "r7") => ({ slug, name, brand, rubricRev, quantity: "50ml", pageUrl: "" });
const OLD = row("old", "SkinInspired The Green Sunscreen - 100% Mineral Sunscreen SPF 50+ Pa++++ (50ml)");
const NEW = row("new", "The Green Mineral Sunscreen SPF 50+ PA++++");
const slugs = (r: Awaited<ReturnType<typeof runProductReview>>) => (r.type === "needs-product" ? r.suggestions.map((s) => s.slug).sort() : r.type);

beforeEach(() => {
  h.catalogue.value = { tableBrands: ["SkinInspired"], rows: [OLD, NEW, row("stale", "The Green Sunscreen Old", "SkinInspired", "r1"), row("night", "Retinol Night Cream")] };
  h.resolve.mockReset();
  h.resolve.mockRejectedValue(new Reached("a new analysis was started"));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("saved analyses are offered before a new one is made", () => {
  it.each(["SkinInspired The Green Sunscreen", "skin inspired green sunscreen", "Skininspired green mineral sunscreen"])("%s", async (q) => {
    const out = await runProductReview(q, { offerSaved: true });
    expect(out).toMatchObject({ type: "needs-product", query: q, canAnalyse: true });
    expect(slugs(out)).toEqual(["new", "old"]);
    expect(h.resolve).not.toHaveBeenCalled();
  });

  it('"green sunscreen" is still asked about, now with the products it fits, and cannot be analysed as it stands', async () => {
    const out = await runProductReview("green sunscreen", { offerSaved: true });
    expect(slugs(out)).toEqual(["new", "old"]);
    expect(out).not.toHaveProperty("canAnalyse");
  });

  it("one general word offers nothing, nor do words that fit many products", async () => {
    expect(slugs(await runProductReview("sunscreen", { offerSaved: true }))).toEqual([]);
    h.catalogue.value.rows.push(...Array.from({ length: 7 }, (_, i) => row(`g${i}`, `Green Sunscreen Number ${i}`)));
    expect(slugs(await runProductReview("green sunscreen", { offerSaved: true }))).toEqual([]);
  });

  it("a product we do not hold goes on to a new analysis", async () => {
    await expect(runProductReview("SkinInspired Purple Sunscreen", { offerSaved: true })).rejects.toThrow(Reached);
  });

  it("goes on to a new analysis once the person has said none is theirs", async () => {
    await expect(runProductReview("SkinInspired The Green Sunscreen", { offerSaved: false })).rejects.toThrow(Reached);
  });
});
