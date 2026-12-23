import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emailOwner } from "./owner-email";

const sources = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
});

describe("emailOwner", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("sends from our own domain to the owner", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    expect(await emailOwner("t", { subject: "S", html: "H" })).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ from: "The Clean Sheet <hello@thecleansheet.in>", to: "sonal@thecleansheet.in", subject: "S", html: "H" });
  });

  it("says no and logs the reason when Resend refuses", async () => {
    fetchMock.mockResolvedValueOnce(new Response("domain not verified", { status: 403 }));
    expect(await emailOwner("t", { subject: "S", html: "H" })).toBe(false);
    expect(console.error).toHaveBeenCalledWith("[t] email not sent", "Resend answered 403: domain not verified");
  });

  it("no sender uses Resend's shared test address", () => {
    for (const f of sources(join(__dirname, ".."))) expect(readFileSync(f, "utf8"), f).not.toMatch(/from:.*resend\.dev/);
  });
});
