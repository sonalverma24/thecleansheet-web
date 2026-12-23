import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ saveStart: vi.fn(), saveCompletion: vi.fn(), overDailyLimit: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/scorecards/store", async (original) => ({ ...(await original<typeof import("@/lib/scorecards/store")>()), ...store }));
const subs = vi.hoisted(() => ({ recordSubscriber: vi.fn() }));
vi.mock("@/lib/subscribers", async (original) => ({ ...(await original<typeof import("@/lib/subscribers")>()), ...subs }));
vi.mock("next/server", () => ({ after: (f: () => unknown) => f() }));

import { SHELF_SCORED } from "@/lib/scorecards/shelf-score";
import { POST as start } from "./start/route";
import { POST as complete } from "./complete/route";

let n = 0;
const post = async (route: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await route(new Request("http://localhost/", { method: "POST", headers: { "x-forwarded-for": `10.2.0.${++n}` }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const id = "3f0c2a54-7f5e-4a39-9a51-0d6a3f1b2c3d";
const lead = { email: " Me@Example.com", newsletter: false, source: "instagram / reel<script>" };
const answers = { ...Object.fromEntries(SHELF_SCORED.map((q) => [q.id, "4"])), who: "both", skin: "dry" };

beforeEach(() => {
  store.saveStart.mockReset().mockResolvedValue(id);
  store.saveCompletion.mockReset().mockResolvedValue({ id, outcome: "saved" });
  store.overDailyLimit.mockReset().mockResolvedValue(false);
  store.send.mockReset().mockResolvedValue(true);
  subs.recordSubscriber.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe("shopper scorecard routes", () => {
  it("saves the email as a shopper and joins the newsletter only when asked", async () => {
    expect((await post(start, lead)).body).toEqual({ id });
    expect(store.saveStart).toHaveBeenCalledWith({ audience: "shopper", email: "me@example.com", source: "instagram / reelscript", marketing_consent_at: null });
    expect(subs.recordSubscriber).not.toHaveBeenCalled();
    await post(start, { ...lead, newsletter: true });
    expect(subs.recordSubscriber).toHaveBeenCalledWith({ email: "me@example.com", source: "Smart Shelf Score" });
  });

  it("scores on the server and emails the result with full links", async () => {
    expect((await post(complete, { id, lead, answers, overall: 100 })).body).toEqual({ emailed: true });
    expect(store.saveCompletion.mock.calls[0][3]).toMatchObject({ overall: 75, tier: "proof-first" });
    const [mail, key] = store.send.mock.calls[0];
    expect(mail).toMatchObject({ to: "me@example.com", subject: "Your Smart Shelf Score: 75 out of 100" });
    expect(mail.html).toContain("https://thecleansheet.in/learn/guides/dry-skin");
    expect(mail.html).not.toMatch(/href="\/|undefined|Claim Readiness/);
    expect(key).toBe(`shelf-${id}`);
  });

  it("does not email twice, over the daily limit, or on bad input", async () => {
    store.saveCompletion.mockResolvedValueOnce({ id, outcome: "repeat" });
    await post(complete, { id, lead, answers });
    store.overDailyLimit.mockResolvedValueOnce(true);
    expect((await post(complete, { id, lead, answers })).body).toEqual({ emailed: false });
    expect((await post(complete, { id, lead, answers: {} })).status).toBe(400);
    expect((await post(complete, { id, lead: { email: "x" }, answers })).status).toBe(400);
    expect(store.send).not.toHaveBeenCalled();
  });
});
