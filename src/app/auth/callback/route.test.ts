import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  getUser: vi.fn(),
}));
const recordSubscriber = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
vi.mock("@/lib/subscribers", () => ({
  parseSubscriber: (email: string, source: string) => ({ email, source }),
  recordSubscriber,
}));

import { GET } from "./route";

const ORIGIN = "https://thecleansheet.in";
const open = async (query: string) =>
  (await GET(new Request(`${ORIGIN}/auth/callback${query}`))).headers.get("location");

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.getUser.mockResolvedValue({ data: { user: { email: "a@example.com", app_metadata: { provider: "email" } } } });
});

describe("/auth/callback", () => {
  it("signs in from an email link without needing the browser that asked for it", async () => {
    expect(await open("?next=%2Fproducts&token_hash=pkce_abc&type=email")).toBe(`${ORIGIN}/products`);
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "pkce_abc", type: "email" });
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("keeps the newsletter choice and the review flag on an email link", async () => {
    expect(await open("?next=%2Fp&openReview=true&subscribe=true&token_hash=abc&type=email")).toBe(`${ORIGIN}/p?openReview=true`);
    expect(recordSubscriber).toHaveBeenCalledWith({ email: "a@example.com", source: "Email sign-in" });
  });

  it("still signs in with a Google code", async () => {
    expect(await open("?next=%2F&code=xyz")).toBe(`${ORIGIN}/`);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("xyz");
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("sends a used or expired link to the error page", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { code: "otp_expired", message: "expired" } });
    expect(await open("?next=%2F&token_hash=abc&type=email")).toBe(`${ORIGIN}/auth/error`);
  });

  it("refuses a link with no token, or with a type that is not a sign-in", async () => {
    expect(await open("?next=%2F")).toBe(`${ORIGIN}/auth/error`);
    expect(await open("?token_hash=abc&type=recovery")).toBe(`${ORIGIN}/auth/error`);
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});
