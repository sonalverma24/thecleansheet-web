import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* A small in-memory stand-in for the purchases table, the private bucket and Razorpay. */
type Row = Record<string, unknown>;
let rows: Row[] = [];
let payments: Record<string, { id: string; amount: number; currency: string; status: string; email?: string }[]> = {};
let nextOrder = 1;
let emails: { to: string; subject: string; attachments: { filename: string; content: string }[]; key: string | null }[] = [];
const getUser = vi.fn();
const download = vi.fn();

function table() {
  const filters: [string, unknown][] = [];
  let patch: Row | null = null;
  const hit = () => rows.filter((r) => filters.every(([k, v]) => r[k] === v));
  const q = {
    select: () => q,
    order: () => q,
    limit: () => q,
    eq: (k: string, v: unknown) => (filters.push([k, v]), q),
    is: (k: string, v: unknown) => (filters.push([k, v]), q),
    update: (p: Row) => ((patch = p), q),
    insert: async (r: Row) => (rows.push({ status: "created", razorpay_payment_id: null, ...r }), { error: null }),
    maybeSingle: async () => ({ data: hit()[0] ?? null, error: null }),
    then: (done: (v: unknown) => void) => {
      const found = hit();
      if (patch) found.forEach((r) => Object.assign(r, patch));
      done({ data: found, error: null });
    },
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: table, storage: { from: () => ({ download }) } }) }));

import { GET as file } from "@/app/api/paid-guides/[slug]/file/route";
import { POST as order } from "@/app/api/paid-guides/[slug]/order/route";
import { POST as confirm } from "@/app/api/paid-guides/[slug]/confirm/route";
import { POST as webhook } from "@/app/api/razorpay/webhook/route";

const ctx = (slug = "little-labels") => ({ params: Promise.resolve({ slug }) });
/* The browser's cookie jar, so a visitor who is not signed in keeps their order between calls. */
let jar = "";
const req = (q = "", body?: unknown) =>
  new Request(`http://localhost/x${q}`, { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers: jar ? { cookie: jar } : {} });
const as = (id: string | null, confirmed = true) =>
  getUser.mockResolvedValue({ data: { user: id ? { id, email: `${id}@example.com`, email_confirmed_at: confirmed ? "2026-12-01" : null } : null } });
const pay = (id: string, status = "captured", amount = 19900, email = "asha@example.com") =>
  (payments[id] = [{ id: `pay_${id}`, amount, currency: "INR", status, email }]);
async function buy(email = "Asha@Example.com ") {
  const res = await order(req("", { email }), ctx());
  const cookie = res.headers.get("set-cookie");
  if (cookie) jar = cookie.split(";")[0];
  return (await res.json()).orderId as string;
}
const state = async () => (await confirm(req(), ctx())).json();
const owned = async () => (await state()).owned;
function hook(orderId: string, secret = "whsec") {
  const body = JSON.stringify({ payload: { payment: { entity: { order_id: orderId } } } });
  return webhook(new Request("http://localhost/h", { method: "POST", body, headers: { "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") } }));
}

beforeEach(() => {
  rows = [];
  jar = "";
  payments = {};
  nextOrder = 1;
  emails = [];
  vi.stubEnv("RESEND_API_KEY", "re_x");
  download.mockReset().mockResolvedValue({ data: new Blob(["%PDF-1.7"]), error: null });
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_x");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "s");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "whsec");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "https://api.resend.com/emails") {
      emails.push({ ...JSON.parse(String(init?.body)), key: new Headers(init?.headers).get("idempotency-key") });
      return Response.json({ id: "email_1" });
    }
    const list = url.match(/\/orders\/([^/]+)\/payments$/);
    if (list) return Response.json({ items: payments[list[1]] ?? [] });
    const capture = url.match(/\/payments\/([^/]+)\/capture$/);
    if (capture) {
      const p = Object.values(payments).flat().find((x) => x.id === capture[1])!;
      p.status = "captured";
      return Response.json(p);
    }
    expect(JSON.parse(String(init?.body)).amount).toBe(19900);
    return Response.json({ id: `order_${nextOrder++}` });
  }));
});

describe("who can get the paid guide", () => {
  it("never gives the file to a visitor who is not signed in, paid or not", async () => {
    as(null);
    expect((await file(req(), ctx())).status).toBe(401);
    pay(await buy());
    expect(await state()).toEqual({ owned: false, paidAs: "as•••@example.com" });
    expect((await file(req(), ctx())).status).toBe(401);
  });

  it("refuses an account that has not paid, including one with an unpaid order", async () => {
    as("asha");
    expect((await file(req(), ctx())).status).toBe(403);
    await buy();
    expect(await owned()).toBe(false);
    expect((await file(req(), ctx())).status).toBe(403);
    expect(download).not.toHaveBeenCalled();
  });

  it("serves the buyer, and still refuses every other account", async () => {
    as("asha");
    pay(await buy());
    expect(await owned()).toBe(true);
    const inline = await file(req(), ctx());
    expect(inline.status).toBe(200);
    expect(inline.headers.get("cache-control")).toBe("private, no-store");
    expect(inline.headers.get("content-disposition")).toMatch(/^inline/);
    expect((await file(req("?download=1"), ctx())).headers.get("content-disposition")).toMatch(/^attachment/);
    as("ravi");
    expect(await owned()).toBe(false);
    expect((await file(req(), ctx())).status).toBe(403);
  });

  it("does not accept a smaller or failed payment", async () => {
    as("asha");
    const id = await buy();
    pay(id, "captured", 100);
    expect(await owned()).toBe(false);
    pay(id, "failed");
    expect(await owned()).toBe(false);
  });

  it("captures a payment that is only authorised", async () => {
    as("asha");
    pay(await buy(), "authorized");
    expect(await owned()).toBe(true);
  });

  it("never charges twice: an unpaid order is reused and an owner is not sold it again", async () => {
    as("asha");
    const id = await buy();
    expect(await buy()).toBe(id);
    pay(id);
    expect(await (await order(req(), ctx())).json()).toEqual({ owned: true, paidAs: null });
    expect(rows).toHaveLength(1);
  });

  it("does not let a test-mode payment unlock the live site", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x");
    as("asha");
    pay(await buy());
    expect(await owned()).toBe(true);
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_live_x");
    expect((await file(req(), ctx())).status).toBe(403);
  });

  it("answers 404 for an unknown guide and 503 when payments are not set up", async () => {
    as("asha");
    expect((await file(req(), ctx("../secrets"))).status).toBe(404);
    vi.stubEnv("RAZORPAY_KEY_SECRET", "");
    expect((await order(req(), ctx())).status).toBe(503);
  });
});

describe("paying without an account, then signing in", () => {
  it("opens the guide for the account with the checkout email, and keeps it with that account", async () => {
    as(null);
    const id = await buy();
    expect(rows[0]).toMatchObject({ user_id: null, email: "asha@example.com" });
    pay(id, "captured", 19900, "");
    expect((await state()).paidAs).toBe("as•••@example.com");
    as("asha");
    expect(await owned()).toBe(true);
    expect((await file(req(), ctx())).status).toBe(200);
    expect(rows[0]).toMatchObject({ user_id: "asha", email: "asha@example.com", status: "paid" });
  });

  it("refuses any other account, and an account that has not confirmed the email", async () => {
    as(null);
    pay(await buy());
    as("ravi");
    expect(await state()).toEqual({ owned: false, paidAs: "as•••@example.com" });
    expect((await file(req(), ctx())).status).toBe(403);
    jar = "";
    as("asha", false);
    expect((await file(req(), ctx())).status).toBe(403);
    expect(rows[0].user_id).toBeNull();
  });

  it("asks for an email first, and opens the guide for that email even if checkout had another", async () => {
    as(null);
    expect((await order(req("", { email: "not-an-email" }), ctx())).status).toBe(400);
    expect((await order(req(), ctx())).status).toBe(400);
    expect(rows).toHaveLength(0);
    pay(await buy("ravi@example.com"), "captured", 19900, "asha@example.com");
    expect((await state()).paidAs).toBe("ra•••@example.com");
    as("asha");
    expect((await file(req(), ctx())).status).toBe(403);
    as("ravi");
    expect((await file(req(), ctx())).status).toBe(200);
  });

  it("does not charge the same browser twice, and does not sell it again once paid", async () => {
    as(null);
    const id = await buy();
    expect(await buy()).toBe(id);
    pay(id);
    expect(await (await order(req(), ctx())).json()).toEqual({ owned: false, paidAs: "as•••@example.com" });
    expect(rows).toHaveLength(1);
  });

  it("a cookie naming someone else's account order reveals nothing", async () => {
    as("asha");
    pay(await buy());
    jar = `guide_order_little-labels=${rows[0].razorpay_order_id}`;
    as(null);
    expect(await state()).toEqual({ owned: false, paidAs: null });
  });
});

describe("Razorpay webhook", () => {
  it("records the checkout email when a buyer without an account closed the tab", async () => {
    as(null);
    const id = await buy();
    jar = "";
    pay(id);
    await hook(id);
    expect(rows[0]).toMatchObject({ status: "paid", email: "asha@example.com" });
    as("asha");
    expect((await file(req(), ctx())).status).toBe(200);
  });

  it("records a purchase when the buyer closed the tab, and removes access after a full refund", async () => {
    as("asha");
    const id = await buy();
    pay(id);
    expect((await hook(id)).status).toBe(200);
    expect((await file(req(), ctx())).status).toBe(200);
    pay(id, "refunded");
    await hook(id);
    expect((await file(req(), ctx())).status).toBe(403);
  });

  it("refuses a forged message and ignores orders that are not ours", async () => {
    as("asha");
    const id = await buy();
    pay(id);
    expect((await hook(id, "wrong")).status).toBe(400);
    expect(rows[0].status).toBe("created");
    expect(await (await hook("order_other")).json()).toEqual({ ok: true, ignored: true });
  });
});

describe("the guide by email", () => {
  it("emails the PDF once to the buyer's email, however many times the payment is confirmed", async () => {
    as(null);
    const id = await buy("Asha@Example.com");
    expect(await state()).toMatchObject({ paidAs: null });
    expect(emails).toHaveLength(0);
    pay(id);
    await state();
    await state();
    await hook(id);
    expect(emails).toHaveLength(1);
    expect(emails[0]).toMatchObject({ to: "asha@example.com", subject: "Your guide: Little Labels", key: `guide-${id}` });
    expect(emails[0].attachments[0].filename).toMatch(/\.pdf$/);
    expect(Buffer.from(emails[0].attachments[0].content, "base64").toString()).toBe("%PDF-1.7");
    const html = (emails[0] as unknown as { html: string }).html;
    expect(html).toContain("https://thecleansheet.in/email/logo.png");
    expect(html).toContain("https://thecleansheet.in/learn/guides/little-labels");
    expect(html).not.toContain("localhost");
  });

  it("sends nothing for an unpaid, short or refunded order, and a failed email does not block access", async () => {
    as("asha");
    const id = await buy();
    pay(id, "captured", 100);
    await state();
    pay(id, "refunded");
    await hook(id);
    expect(emails).toHaveLength(0);

    rows = [];
    download.mockResolvedValueOnce({ data: null, error: { message: "gone" } });
    pay(await buy());
    expect(await owned()).toBe(true);
    expect(emails).toHaveLength(0);
  });
});

it("the paid PDF is not in this public repository", () => {
  const tracked = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" });
  expect(tracked).not.toMatch(/little[-_ ]labels.*\.pdf/i);
});
