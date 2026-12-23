import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAMPLE_EXAMPLE_SUNSCREEN, SAMPLE_MINIMALIST_B5 } from "@/data/analysis/sample-reviews";
import { ANALYSER_FLAGS } from "@/lib/analyser-flags";

/* Pages render side by side, in a build and on a live server. The big table reads must run once for all of them, not once per page.
   Only the database is replaced (it counts what it is asked for); next/cache runs every callback, as an empty data cache does. */
const h = vi.hoisted(() => {
  const state = { reads: [] as string[], tables: {} as Record<string, unknown[]>, fail: false };
  const query = (table: string) => {
    let cols = "", one = false, from = 0, to = 999, slug: string | null = null;
    const q: Record<string, unknown> = {
      select: (c: string) => { cols = c; return q; },
      in: () => q, order: () => q, limit: () => q,
      eq: (_c: string, v: string) => { slug = v; return q; },
      range: (a: number, b: number) => { from = a; to = b; return q; },
      maybeSingle: () => { one = true; return q; },
      then: (resolve: (v: unknown) => void) => {
        if (!one) state.reads.push(`${table}: ${cols}`);
        const rows = state.tables[table] ?? [];
        const failed = state.fail;
        setTimeout(() => resolve(failed ? { data: null, error: new Error("timeout") }
          : { data: one ? rows.find((r) => (r as { slug: string }).slug === slug) ?? null : rows.slice(from, to + 1), error: null }), 5);
      },
    };
    return q;
  };
  return { state, client: { from: query } };
});
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => h.client }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn, revalidateTag: () => undefined, revalidatePath: () => undefined }));

import { bustCatalogueCache, sharedRead } from "@/lib/data-cache";
import { getBrandCatalogue } from "@/lib/analysed-catalogue";
import { getDirectoryIngredientBySlug, getDirectoryIngredients } from "@/lib/ingredient-directory";
import { deriveVerdict, listRepositoryCatalogueProducts, listReviewIndex } from "@/lib/product-review-engine";

const reads = (part: string) => h.state.reads.filter((r) => r.includes(part)).length;
const discovered = (inci_name: string, slug: string) => ({ inci_name, slug, common_names: [], function: "Humectant", description: null, concern_level: "low", why_used: null, why_matters: null, regulatory_note: null });

beforeEach(() => {
  vi.stubEnv(ANALYSER_FLAGS.pillsPage, "1");
  bustCatalogueCache();
  h.state.reads = [];
  h.state.fail = false;
  h.state.tables = {
    product_reviews: [["zeta", SAMPLE_MINIMALIST_B5], ["alpha", SAMPLE_EXAMPLE_SUNSCREEN]].map(([slug, review]) => ({
      product_slug: slug, product_name: slug, brand: "B", reviewed_at: "2026-10-20T00:00:00Z",
      result: { type: "product-review", review, verdict: deriveVerdict(review as typeof SAMPLE_MINIMALIST_B5) },
    })),
    ingredients: [discovered("Zzz Test Extract (Leaf)", "stored-elsewhere")],
  };
});
afterEach(() => vi.unstubAllEnvs());

describe("reads shared by pages that render together", () => {
  it("the tiles and the review index use one read of the full analyses, however many pages ask", async () => {
    const [tiles, index] = await Promise.all([listRepositoryCatalogueProducts(1000), listReviewIndex(), listRepositoryCatalogueProducts(1000), listReviewIndex(), listRepositoryCatalogueProducts(1)]);
    expect(reads("reviewed_at, result")).toBe(1);
    expect(reads("listing:")).toBe(1);
    expect(tiles.map((t) => t.slug)).toEqual(["zeta", "alpha"]); // newest first, as the database returned them
    expect(index.map((r) => r.slug)).toEqual(["alpha", "zeta"]); // by address
  });

  it("the ingredient list and the search catalogue are each read once", async () => {
    await Promise.all([getDirectoryIngredients(), getDirectoryIngredients(), getBrandCatalogue(), getBrandCatalogue()]);
    expect(reads("ingredients:")).toBe(1);
    expect(reads("quantity:")).toBe(1);
  });

  it("an unknown ingredient address uses the shared list, and a database error still reaches a strict caller", async () => {
    const [hit, miss] = await Promise.all([getDirectoryIngredientBySlug("zzz-test-extract-leaf", { strict: true }), getDirectoryIngredientBySlug("no-such-thing-here", { strict: true })]);
    expect(hit?.INCI_Name).toBe("Zzz Test Extract (Leaf)");
    expect(miss).toBeNull();
    expect(reads("ingredients:")).toBe(1);
    h.state.fail = true;
    await expect(getDirectoryIngredientBySlug("no-such-thing-here", { strict: true })).rejects.toThrow("timeout");
    expect(await getDirectoryIngredientBySlug("no-such-thing-here")).toBeNull();
  });
});

describe("sharedRead", () => {
  it("a live server reads again once a read has ended; a build keeps the answer", async () => {
    const read = vi.fn(async () => 1);
    await sharedRead("k", "t", read);
    await sharedRead("k", "t", read);
    expect(read).toHaveBeenCalledTimes(2);
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    await sharedRead("k", "t", read);
    await sharedRead("k", "t", read);
    expect(read).toHaveBeenCalledTimes(3);
    bustCatalogueCache("t");
  });

  it("is shared between separately bundled copies of the module (pages and route handlers)", async () => {
    vi.resetModules();
    const copy = await import("@/lib/data-cache");
    expect(copy.sharedRead).not.toBe(sharedRead);
    const read = vi.fn(async () => 1);
    await Promise.all([sharedRead("c", "t", read), copy.sharedRead("c", "t", read)]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("a failed read is not kept, even in a build", async () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    const read = vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValue(2);
    await expect(Promise.all([sharedRead("f", "t", read), sharedRead("f", "t", read)])).rejects.toThrow("timeout");
    expect(read).toHaveBeenCalledTimes(1);
    expect(await sharedRead("f", "t", read)).toBe(2);
    bustCatalogueCache("t");
  });

  it("a read that began before a save does not answer a page that asks after it", async () => {
    let finishOld: (v: string) => void = () => {};
    const old = sharedRead("s", "t", () => new Promise<string>((r) => { finishOld = r; }));
    bustCatalogueCache("t");
    const fresh = sharedRead("s", "t", async () => "new");
    finishOld("old");
    expect(await old).toBe("old");
    expect(await fresh).toBe("new");
  });
});
