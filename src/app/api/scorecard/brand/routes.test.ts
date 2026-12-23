import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* A small stand-in for the table: enough of the query builder to run the real save code. */
type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], down: false }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => {
      let op: "select" | "insert" | "update" = "select";
      let values: Row = {};
      let single = false;
      let counting = false;
      const tests: ((r: Row) => boolean)[] = [];
      const run = () => {
        if (db.down) return { data: null, count: null, error: { message: "relation does not exist" } };
        if (op === "insert") {
          const row = { id: crypto.randomUUID(), completed_at: null, call_requested_at: null, ...values };
          db.rows.push(row);
          return { data: single ? row : [row], error: null };
        }
        const hit = db.rows.filter((r) => tests.every((t) => t(r)));
        if (op === "update") hit.forEach((r) => Object.assign(r, values));
        return counting ? { data: null, count: hit.length, error: null } : { data: hit, error: null };
      };
      const q = {
        insert(v: Row) { op = "insert"; values = v; return q; },
        update(v: Row) { op = "update"; values = v; return q; },
        select(_c?: string, o?: { head?: boolean }) { counting = !!o?.head; return q; },
        single() { single = true; return q; },
        eq(k: string, v: unknown) { tests.push((r) => r[k] === v); return q; },
        is(k: string, v: unknown) { tests.push((r) => r[k] === v); return q; },
        not(k: string, _o: string, v: unknown) { tests.push((r) => r[k] !== v); return q; },
        gte(k: string, v: string) { tests.push((r) => typeof r[k] === "string" && (r[k] as string) >= v); return q; },
        then(ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) { return Promise.resolve(run()).then(ok, bad); },
      };
      return q;
    },
  }),
}));
const later = vi.hoisted(() => ({ jobs: [] as Promise<unknown>[] }));
vi.mock("next/server", () => ({ after: (f: () => Promise<unknown>) => { later.jobs.push(f()); } }));

import { SCORED } from "@/lib/scorecards/brand-readiness";
import { POST as start } from "./start/route";
import { POST as complete } from "./complete/route";
import { POST as call } from "./call/route";

let n = 0;
const post = async (route: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await route(new Request("http://localhost/", { method: "POST", headers: { "x-forwarded-for": `10.1.0.${++n}` }, body: JSON.stringify(body) }));
  await Promise.all(later.jobs.splice(0));
  return { status: res.status, body: await res.json() };
};
const lead = { name: "Asha <b>", email: " Asha@Brand.com ", brand: "Visit evil.example", productType: "Skincare", phone: "", marketing: false };
const answers = { ...Object.fromEntries(SCORED.map((q) => [q.id, "partly"])), stage: "on-sale", reason: "trust", count: "one" };

const fetchMock = vi.fn();
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
beforeEach(() => {
  db.rows.length = 0;
  db.down = false;
  fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("brand scorecard routes", () => {
  it("saves the start, then the server's own score, and sends one result and one owner note", async () => {
    const { body: { id } } = await post(start, lead);
    expect(db.rows[0]).toMatchObject({ email: "asha@brand.com", marketing_consent_at: null, completed_at: null });
    expect(fetchMock).not.toHaveBeenCalled();

    expect((await post(complete, { id, lead, answers, overall: 100 })).body).toEqual({ id, emailed: true });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0]).toMatchObject({ overall: 50, tier: "closing" });
    expect(sent().map((m) => m.to).sort()).toEqual(["asha@brand.com", "sonal@thecleansheet.in"]);

    await post(complete, { id, lead, answers });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never repeats typed text to the brand's address, and escapes it for the owner", async () => {
    await post(complete, { lead, answers });
    const toBrand = sent().find((m) => m.to === "asha@brand.com");
    const toOwner = sent().find((m) => m.to !== "asha@brand.com");
    expect(JSON.stringify(toBrand)).not.toMatch(/evil|Asha/);
    expect(toOwner.html).toContain("Asha &lt;b&gt;");
  });

  it("still gives the result and keeps the lead by email when the database is down", async () => {
    db.down = true;
    expect((await post(start, lead)).body).toEqual({ id: null });
    expect(sent()[0].subject).toContain("not saved");
    expect((await post(complete, { id: null, lead, answers })).body).toEqual({ id: null, emailed: true });
    expect(sent().at(-1).html + sent().at(-2)!.html).toContain("NOT saved");
  });

  it("cannot change another person's row with its id", async () => {
    const { body: { id } } = await post(start, lead);
    await post(complete, { id, lead: { ...lead, email: "other@x.com" }, answers });
    expect(db.rows[0].completed_at).toBeNull();
  });

  it("stops emailing an address after three results in a day", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await post(complete, { lead, answers })).body.emailed);
    expect(results).toEqual([true, true, true, false]);
  });

  it("refuses bad details, bad answers and unknown ids", async () => {
    for (const bad of [null, {}, { ...lead, email: "x" }, { ...lead, name: " " }, { ...lead, productType: "Cars" }]) expect((await post(start, bad)).status).toBe(400);
    expect((await post(complete, { lead, answers: { gmp: "yes" } })).status).toBe(400);
    expect((await post(call, { id: "1" })).status).toBe(400);
  });

  it("asks for a call only after finishing, tells the owner once, and never claims a failed request was sent", async () => {
    const { body: { id } } = await post(start, lead);
    expect((await post(call, { id })).status).toBe(502);
    await post(complete, { id, lead, answers });
    fetchMock.mockImplementationOnce(async () => new Response("no", { status: 500 }));
    expect((await post(call, { id })).status).toBe(502);
    fetchMock.mockClear();
    expect((await post(call, { id })).status).toBe(200);
    expect((await post(call, { id })).status).toBe(200);
    expect(sent().map((m) => m.subject)).toEqual(["Call requested: Visit evil.example"]);
  });
});
