import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ user: null as object | null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: auth.user } }) } }) }));
vi.mock("@/lib/product-review-engine", () => ({ getStoredReview: async () => null, listRepositoryCatalogueProducts: async () => [] }));
vi.mock("@/lib/compare-facts", () => ({ compareFactsOf: (slug: string) => ({ ok: true, facts: { slug, name: `Name ${slug}`, brand: "B", type: slug.startsWith("soap") ? "Soaps & bars" : "Sunscreens" } }) }));
vi.mock("@/lib/compare-products", () => ({ buildComparison: () => ({}), displayName: (f: { name: string }) => f.name }));
vi.mock("@/components/compare/CompareView", () => ({ default: () => <p>THE RESULT</p> }));
vi.mock("@/components/compare/TrackView", () => ({ default: () => null }));
vi.mock("@/components/compare/ComparePicker", () => ({ default: () => null }));
vi.mock("@/components/compare/SignInToCompare", () => ({ default: ({ names }: { names: string[] }) => <p>ASK {names.join(" + ")}</p> }));

import ComparePage from "./page";

const page = async (items: string) => renderToStaticMarkup(await ComparePage({ searchParams: Promise.resolve({ items }) }));

describe("a comparison's result needs a sign-in", () => {
  beforeEach(() => { auth.user = null; });

  it("leaves the result out of the page for a signed-out visitor, and names their products", async () => {
    const html = await page("sun-a,sun-b");
    expect(html).toContain("ASK Name sun-a + Name sun-b");
    expect(html).not.toContain("THE RESULT");
  });

  it("shows the result to a signed-in visitor", async () => {
    auth.user = { id: "u1" };
    const html = await page("sun-a,sun-b");
    expect(html).toContain("THE RESULT");
    expect(html).not.toContain("ASK");
  });

  it("does not ask for a sign-in when there is no result to show", async () => {
    expect(await page("sun-a,soap-b")).toContain("different kinds of product");
  });
});
