import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTable, type Row } from "@/lib/scorecards/fake-table.test-helper";

const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], down: false }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: () => fakeTable(db) }) }));
const auth = vi.hoisted(() => ({ user: null as { id: string; email: string } | null }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: auth.user } }) } }) }));
const later = vi.hoisted(() => ({ jobs: [] as Promise<unknown>[] }));
vi.mock("next/server", () => ({ after: (f: () => Promise<unknown>) => { later.jobs.push(f()); } }));

import { SCORED } from "@/lib/scorecards/brand-readiness";
import { SHELF_SCORED } from "@/lib/scorecards/shelf-score";
import { POST as brandDraft } from "./brand/draft/route";
import { POST as brandComplete } from "./brand/complete/route";
import { POST as call } from "./brand/call/route";
import { POST as shelfDraft } from "./shopper/draft/route";
import { POST as shelfComplete } from "./shopper/complete/route";
import { GET as shelfLast } from "./shopper/last/route";

let n = 0;
const post = async (route: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await route(new Request("http://localhost/", { method: "POST", headers: { "x-forwarded-for": `10.1.0.${++n}` }, body: JSON.stringify(body) }));
  await Promise.all(later.jobs.splice(0));
  return { status: res.status, body: await res.json() };
};
const asha = { id: "u-asha", email: "Asha@Brand.com" };
const other = { id: "u-other", email: "other@x.com" };
const lead = { name: "Asha <b>", brand: "Visit evil.example", productType: "Skincare", phone: "", marketing: false, source: "instagram / reel<script>" };
const answers = { ...Object.fromEntries(SCORED.map((q) => [q.id, "partly"])), stage: "on-sale", reason: "trust", count: "one" };
const shelf = { ...Object.fromEntries(SHELF_SCORED.map((q) => [q.id, "4"])), who: "both", skin: "dry" };
const weaker = { ...shelf, ...Object.fromEntries(SHELF_SCORED.map((q) => [q.id, "2"])) };

const fetchMock = vi.fn();
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
beforeEach(() => {
  db.rows.length = 0;
  db.down = false;
  auth.user = asha;
  fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("both scorecards need a sign-in for the score", () => {
  it("holds the answers without an email or a score, and gives nothing back until sign-in", async () => {
    auth.user = null;
    const { body } = await post(shelfDraft, { answers: shelf });
    expect(body).toEqual({ id: db.rows[0].id });
    expect(db.rows[0]).toMatchObject({ audience: "shopper", email: null, user_id: null, completed_at: null });
    expect(db.rows[0]).not.toHaveProperty("overall");
    for (const [route, a] of [[shelfComplete, shelf], [brandComplete, answers]] as const) {
      const res = await post(route, { id: body.id, lead, answers: a });
      expect(res).toEqual({ status: 401, body: { error: "Sign in to see your score" } });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("finds the held answers when the sign-in link opens in another browser", async () => {
    auth.user = null;
    const shopper = (await post(shelfDraft, { answers: shelf, lead: { source: "reel" } })).body.id;
    const brand = (await post(brandDraft, { lead: { ...lead, marketing: true }, answers })).body.id;
    auth.user = asha;
    expect((await post(shelfComplete, { id: shopper })).body).toMatchObject({ id: shopper, answers: shelf, to: "asha@brand.com", emailed: true });
    expect((await post(brandComplete, { id: brand })).body).toMatchObject({ id: brand, answers, lead: { brand: lead.brand } });
    expect(db.rows).toHaveLength(2);
    expect(db.rows[0]).toMatchObject({ user_id: asha.id, source: "reel", overall: 75 });
    expect(db.rows[1].marketing_consent_at).not.toBeNull();
  });

  it("never shows or changes a result that belongs to someone else", async () => {
    const id = (await post(shelfComplete, { answers: shelf })).body.id;
    auth.user = other;
    expect((await post(shelfComplete, { id })).status).toBe(404);
    await post(shelfComplete, { id, answers: weaker });
    expect(db.rows[0]).toMatchObject({ user_id: asha.id, email: "asha@brand.com", overall: 75 });
    expect(db.rows).toHaveLength(2);
  });

  it("does not release held answers after a day, and deletes unclaimed ones after a week", async () => {
    const days = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
    const row = (id: string, created: string, extra: Row = {}): Row => ({ id, audience: "shopper", user_id: null, completed_at: null, created_at: created, answers: shelf, source: "", ...extra });
    const late = "3f0c2a54-7f5e-4a39-9a51-0d6a3f1b2c3d";
    db.rows.push(row(late, days(2)), row("old", days(8)), row("done", days(30), { user_id: asha.id, completed_at: days(30) }));
    expect((await post(shelfComplete, { id: late })).status).toBe(404);
    await post(shelfDraft, { answers: shelf });
    expect(db.rows.map((r) => r.id)).toEqual([late, "done", expect.any(String)]);
  });
});

describe("shopper scorecard", () => {
  it("scores on the server, emails the signed-in address once with full links", async () => {
    const first = await post(shelfComplete, { answers: shelf, lead: { source: lead.source, email: "victim@x.com" }, overall: 100 });
    expect(db.rows[0]).toMatchObject({ overall: 75, tier: "proof-first", source: "instagram / reelscript", email: "asha@brand.com" });
    const [mail] = sent();
    expect(mail).toMatchObject({ to: "asha@brand.com", subject: "Your Smart Shelf Score: 75 out of 100" });
    expect(mail.html).toContain("https://thecleansheet.in/learn/guides/dry-skin");
    expect(mail.html).not.toMatch(/href="\/|undefined|Claim Readiness/);
    expect((await post(shelfComplete, { id: first.body.id, answers: shelf })).body.emailed).toBe(true);
    expect(sent()).toHaveLength(1);
  });

  it("compares a retake with the last score, and remembers the habit for the start screen", async () => {
    expect((await post(shelfComplete, { answers: weaker })).body.previous).toBeNull();
    expect((await (await shelfLast()).json()).last).toMatchObject({ overall: 25, habit: expect.any(String) });
    expect((await post(shelfComplete, { answers: shelf })).body.previous).toMatchObject({ overall: 25 });
    auth.user = other;
    expect((await (await shelfLast()).json()).last).toBeNull();
    auth.user = null;
    expect((await (await shelfLast()).json()).last).toBeNull();
  });

  it("stops emailing after three results in a day, and still scores when the database is down", async () => {
    const emailed = [];
    for (let i = 0; i < 4; i++) emailed.push((await post(shelfComplete, { answers: shelf })).body.emailed);
    expect(emailed).toEqual([true, true, true, false]);
    db.down = true;
    expect((await post(shelfDraft, { answers: shelf })).body).toEqual({ id: null });
    expect(await post(shelfComplete, { answers: shelf })).toMatchObject({ status: 200, body: { id: null, emailed: true } });
    expect((await post(shelfDraft, { answers: {} })).status).toBe(400);
  });
});

describe("brand scorecard", () => {
  it("sends one result and one owner note, and never repeats typed text to the brand", async () => {
    const { body } = await post(brandComplete, { lead, answers });
    expect(db.rows[0]).toMatchObject({ overall: 50, tier: "closing", marketing_consent_at: null });
    const toBrand = sent().find((m) => m.to === "asha@brand.com");
    const toOwner = sent().find((m) => m.to === "sonal@thecleansheet.in");
    expect(sent()).toHaveLength(2);
    expect(JSON.stringify(toBrand)).not.toMatch(/evil|Asha/);
    expect(toOwner).toMatchObject({ reply_to: "asha@brand.com" });
    expect(toOwner.html).toContain("Asha &lt;b&gt;");
    await post(brandComplete, { id: body.id, lead, answers });
    expect(sent()).toHaveLength(2);
  });

  it("keeps the lead by email when the database is down", async () => {
    db.down = true;
    expect((await post(brandComplete, { lead, answers })).body).toMatchObject({ id: null, emailed: true });
    expect(sent().find((m) => m.to === "sonal@thecleansheet.in").html).toContain("NOT saved");
  });

  it("refuses bad details, bad answers and unknown ids", async () => {
    for (const bad of [null, {}, { ...lead, name: " " }, { ...lead, productType: "Cars" }]) expect((await post(brandDraft, { lead: bad, answers })).status).toBe(400);
    expect((await post(brandDraft, { lead, answers: { gmp: "yes" } })).status).toBe(400);
    expect((await post(call, { id: "1" })).status).toBe(400);
  });

  it("lets only the person who finished ask for a call, tells the owner once, and never claims a failed request was sent", async () => {
    const { body: { id } } = await post(brandComplete, { lead, answers });
    auth.user = other;
    expect((await post(call, { id })).status).toBe(502);
    auth.user = null;
    expect((await post(call, { id })).status).toBe(401);
    auth.user = asha;
    fetchMock.mockImplementationOnce(async () => new Response("no", { status: 500 }));
    expect((await post(call, { id })).status).toBe(502);
    fetchMock.mockClear();
    expect((await post(call, { id })).status).toBe(200);
    expect((await post(call, { id })).status).toBe(200);
    expect(sent().map((m) => m.subject)).toEqual(["Call requested: Visit evil.example"]);
  });
});
