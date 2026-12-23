import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTable, type Row } from "./fake-table.test-helper";

const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], down: false, reads: 0 }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => { db.reads++; return fakeTable(db); } }) }));
const auth = vi.hoisted(() => ({ user: null as { id: string; email: string } | null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: auth.user } }) } }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect ${to}`); } }));

import { renderToStaticMarkup } from "react-dom/server";
import Page from "@/app/admin/scorecards/page";
import { SCORED } from "./brand-readiness";
import { SHELF_SCORED } from "./shelf-score";
import { loadResults } from "./admin-results";

const brand = (over: Row = {}): Row => ({
  id: "b1", audience: "brand", user_id: "u1", email: "asha@brand.com", name: "Asha", brand: "Brand <b>One</b>", product_type: "Skincare", phone: "98",
  source: "", answers: { [SCORED[0].id]: SCORED[0].options[0].value, stage: "on-sale" }, area_scores: { legal: 80, claims: 20 },
  overall: 62, tier: "closing", completed_at: "2026-12-23T10:00:00Z", call_requested_at: null, marketing_consent_at: null, ...over,
});
const shopper: Row = {
  id: "s1", audience: "shopper", user_id: "u2", email: "shopper@x.com", source: "instagram", answers: { [SHELF_SCORED[0].id]: "gone", skin: "dry" },
  area_scores: { label: 50 }, overall: 68, tier: "curious", completed_at: "2026-12-23T11:00:00Z",
};
const unclaimed = brand({ id: "b2", user_id: null, email: null, name: "Private Person", completed_at: null });
const html = async (type?: string) => renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ type }) }));

beforeEach(() => {
  db.rows = [brand(), shopper, unclaimed];
  db.down = false;
  db.reads = 0;
  auth.user = { id: "a", email: "owner@example.com" };
  vi.stubEnv("ADMIN_EMAILS", "owner@example.com");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("who can open the page", () => {
  it("turns away visitors and ordinary accounts before anything is read", async () => {
    auth.user = null;
    await expect(html()).rejects.toThrow("redirect /account");
    auth.user = { id: "x", email: "shopper@x.com" };
    await expect(html()).rejects.toThrow("redirect /");
    expect(db.reads).toBe(0);
  });
});

describe("results", () => {
  it("keeps brands and shoppers apart and counts those who never signed in", async () => {
    const b = await loadResults("brand");
    expect(b.rows.map((r) => r.id)).toEqual(["b1"]);
    expect([b.finished, b.unclaimed]).toEqual([1, 1]);
    const s = await loadResults("shopper");
    expect(s.rows.map((r) => r.id)).toEqual(["s1"]);
    expect([s.finished, s.unclaimed]).toEqual([1, 0]);
  });

  it("shows questions, answers and result names in words, and keeps an answer that no longer exists", async () => {
    const [b] = (await loadResults("brand")).rows;
    expect(b.tier).toBe("Closing Gaps");
    expect(b.answers[0]).toEqual({ question: SCORED[0].text, answer: SCORED[0].options[0].label });
    expect(b.answers[1].answer).toBe("On sale");
    const [s] = (await loadResults("shopper")).rows;
    expect(s.answers.map((a) => a.answer)).toEqual(["gone", "Dry"]);
  });
});

describe("the page", () => {
  it("shows a brand's details safely, and nothing about people who never signed in", async () => {
    const out = await html();
    expect(out).toContain("mailto:asha@brand.com");
    expect(out).toContain("Brand &lt;b&gt;One&lt;/b&gt;");
    expect(out).not.toContain("Private Person");
    expect(out).not.toContain("shopper@x.com");
  });

  it("shows shoppers on their own tab", async () => {
    const out = await html("shopper");
    expect(out).toContain("shopper@x.com");
    expect(out).not.toContain("asha@brand.com");
  });

  it("says so when results can't be read, rather than showing none", async () => {
    db.down = true;
    const out = await html();
    expect(out).toContain("couldn’t be loaded");
    expect(out).not.toContain("has finished the scorecard yet");
  });
});
