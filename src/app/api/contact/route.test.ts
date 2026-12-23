import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const good = { name: "Asha", company: "", email: "asha@example.com", topic: "press", message: "Hello <b>there</b>\nSecond line" };
let ip = 0;
// A fresh address each time, so the tests do not trip the rate limit on each other.
const send = (body: unknown, from = `10.0.0.${++ip}`) =>
  POST(new Request("http://localhost/api/contact", { method: "POST", headers: { "x-forwarded-for": from }, body: JSON.stringify(body) }));

describe("/api/contact", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 200 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("emails the message with the sender as reply-to, and escapes it", async () => {
    expect((await send(good)).status).toBe(200);
    const mail = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(mail.reply_to).toBe("asha@example.com");
    // Our own domain: Resend refuses its shared onboarding@resend.dev address for anyone but the account's owner.
    expect(mail.from).toBe("The Clean Sheet <hello@thecleansheet.in>");
    expect(mail.subject).toBe("Contact form: Press & media · Asha");
    expect(mail.html).toContain("Hello &lt;b&gt;there&lt;/b&gt;");
  });

  it("never says it worked when the email was not accepted", async () => {
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 422 }));
    expect((await send(good)).status).toBe(503);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect((await send(good)).status).toBe(503);
    vi.stubEnv("RESEND_API_KEY", "");
    expect((await send(good)).status).toBe(503);
  });

  it.each([["name", ""], ["email", "nope"], ["message", "   "]])("refuses a bad %s without sending", async (field, value) => {
    expect((await send({ ...good, [field]: value })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("drops a bot that fills the hidden field", async () => {
    expect((await send({ ...good, website: "http://spam.example" })).status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limits one address to five messages a minute", async () => {
    for (let i = 0; i < 5; i++) expect((await send(good, "10.9.9.9")).status).toBe(200);
    expect((await send(good, "10.9.9.9")).status).toBe(429);
  });
});
