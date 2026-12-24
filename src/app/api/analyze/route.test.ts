import { beforeEach, describe, expect, it, vi } from "vitest";

/* /api/analyze runs paid model calls, so only a signed-in admin may reach the engine. */
const h = vi.hoisted(() => ({ getUser: vi.fn(), runDeepScan: vi.fn() }));

// The real requireAdmin runs here; only the Supabase session behind it is replaced.
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: h.getUser } }) }));
vi.mock("@/lib/review-engine", () => ({ runDeepScan: h.runDeepScan, compactClaimFindings: () => null }));

import { POST } from "./route";

const request = (body: unknown = { query: "Gentle Cleanser" }) =>
  new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const signedInAs = (email: string | null) => h.getUser.mockResolvedValue({ data: { user: email ? { email } : null } });

beforeEach(() => {
  vi.stubEnv("ADMIN_EMAILS", "owner@example.com");
  h.getUser.mockReset();
  h.runDeepScan.mockReset().mockResolvedValue({ type: "single", scorecard: { score: 80 }, verdict: { status: "verified" } });
});

describe("POST /api/analyze", () => {
  it.each([
    ["a signed-out caller", null, 401, "Unauthorized"],
    ["a signed-in non-admin", "shopper@example.com", 403, "Forbidden"],
  ])("refuses %s before reading the body or calling the engine", async (_who, email, status, error) => {
    signedInAs(email);
    const req = request();
    const res = await POST(req);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error });
    expect(req.bodyUsed).toBe(false);
    expect(h.runDeepScan).not.toHaveBeenCalled();
  });

  it("does not reach the engine when the session check itself fails", async () => {
    h.getUser.mockRejectedValue(new Error("auth down"));
    await expect(POST(request())).rejects.toThrow("auth down");
    expect(h.runDeepScan).not.toHaveBeenCalled();
  });

  it("lets an admin run the scoring", async () => {
    signedInAs("owner@example.com");
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: "single", scorecard: { score: 80 }, verdict: { status: "verified" } });
    expect(h.runDeepScan).toHaveBeenCalledWith("Gentle Cleanser", null);
  });

  it("still answers 400 to an admin who sends no query", async () => {
    signedInAs("owner@example.com");
    expect((await POST(request({}))).status).toBe(400);
    expect(h.runDeepScan).not.toHaveBeenCalled();
  });
});
