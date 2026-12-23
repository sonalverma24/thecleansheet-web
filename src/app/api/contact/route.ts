/* ────────────────────────────────────────────────────────────────
   /api/contact - the message form on /contact.

   The message is emailed to the owner (Resend, like the other lead forms) with the sender as reply-to, so answering it is one
   click. It answers success only when the email was accepted: the form then offers a mailto link instead of losing the message.
──────────────────────────────────────────────────────────────── */

import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { CONTACT_TOPICS, EMAIL_RE, MAX_MESSAGE } from "@/lib/contact-form";

export const dynamic = "force-dynamic";

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** One line only: these go into the subject. */
const line = (v: unknown, max: number): string => text(v, max).replace(/\s+/g, " ");
const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(req: Request) {
  if (!rateLimit(req, "contact", 5)) return rateLimited();

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid request" }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid request" }, { status: 400 });

  // Honeypot: people never see this field, so anything in it is a bot. Answer as if it worked.
  if (text(body.website, 200)) return Response.json({ success: true });

  const name = line(body.name, 120);
  const company = line(body.company, 160);
  const email = line(body.email, 254);
  const message = text(body.message, MAX_MESSAGE);
  const topic = CONTACT_TOPICS.find((t) => t.value === body.topic)?.label ?? "Not selected";

  if (!name) return Response.json({ error: "Please add your name." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return Response.json({ error: "Please check your email address." }, { status: 400 });
  if (!message) return Response.json({ error: "Please write a message." }, { status: 400 });

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[contact] RESEND_API_KEY is not set");
    return Response.json({ error: "Could not send your message" }, { status: 503 });
  }

  const row = (k: string, v: string) => `<p style="font-size:14px;color:#282828;margin:0 0 6px"><strong>${k}:</strong> ${escapeHtml(v)}</p>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: "The Clean Sheet™ <onboarding@resend.dev>",
        to: "sonal@thecleansheet.in",
        reply_to: email,
        subject: `Contact form: ${topic} · ${name}`,
        html: `
          <div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5dfd6;border-radius:12px">
            <p style="font-size:12px;font-weight:700;color:#248179;text-transform:uppercase;letter-spacing:.1em;margin:0 0 16px">The Clean Sheet™ · Contact form</p>
            ${row("Name", name)}${company ? row("Company", company) : ""}${row("Email", email)}${row("About", topic)}
            <p style="font-size:15px;line-height:1.6;color:#282828;margin:16px 0 0;padding-top:16px;border-top:1px solid #e5dfd6;white-space:pre-wrap">${escapeHtml(message)}</p>
          </div>`,
      }),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
  } catch (e) {
    console.error("[contact] could not send the message", e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not send your message" }, { status: 503 });
  }
  return Response.json({ success: true });
}
