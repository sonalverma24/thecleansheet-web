import { PAID_GUIDES_BUCKET, type PaidGuide } from "@/lib/paid-guides";
import { createAdminClient } from "@/lib/supabase/admin";

/* The email a buyer gets once their payment is confirmed, with the guide attached. It is a copy for
   their convenience: the guide page stays the way to open it, so a failed email never blocks access.
   Sent through Resend. The sender's domain must be verified in Resend (GUIDE_EMAIL_FROM overrides it). */

const SITE = "https://thecleansheet.in";
const DEFAULT_FROM = "The Clean Sheet <hello@thecleansheet.in>";

function html(guide: PaidGuide): string {
  const name = guide.title.replace(/\.$/, "");
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#262525;font-size:15px;line-height:1.6">
  <p style="font-size:20px;margin:0 0 16px">Thank you for buying ${name}.</p>
  <p>Your guide is attached to this email as a PDF. Download it to fill in the worksheets.</p>
  <p>You can also read it online at any time: go to <a href="${SITE}${guide.href}" style="color:#248179">${SITE.replace("https://", "")}${guide.href}</a>
  and sign in with this email address.</p>
  <p>The guide is for your own use. Please don’t share or resell it.</p>
  <p>Questions? Just reply to this email, or write to <a href="mailto:hello@thecleansheet.in" style="color:#248179">hello@thecleansheet.in</a>.</p>
  <p style="margin-top:24px">The Clean Sheet</p>
  <p style="font-size:12px;color:#8E8B8B;margin-top:24px">You’re getting this because this email was used to buy ${name} on thecleansheet.in.
  See our <a href="${SITE}/refund-policy" style="color:#8E8B8B">refund policy</a>.</p>
</div>`;
}

/** Email the guide to a buyer. Never throws: returns false and logs when it could not be sent. */
export async function sendGuideEmail(guide: PaidGuide, to: string, orderId: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[guide-email] RESEND_API_KEY is not set; not sent for", orderId);
    return false;
  }
  try {
    const { data, error } = await createAdminClient().storage.from(PAID_GUIDES_BUCKET).download(guide.file);
    if (error || !data) throw new Error(`guide file: ${error?.message ?? "missing"}`);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        // One email per order, even if two confirmations race.
        "Idempotency-Key": `guide-${orderId}`,
      },
      body: JSON.stringify({
        from: process.env.GUIDE_EMAIL_FROM || DEFAULT_FROM,
        to,
        reply_to: "hello@thecleansheet.in",
        subject: `Your guide: ${guide.title.replace(/\.$/, "")}`,
        html: html(guide),
        attachments: [{ filename: guide.downloadName, content: Buffer.from(await data.arrayBuffer()).toString("base64") }],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return true;
  } catch (e) {
    console.error("[guide-email] not sent for", orderId, e);
    return false;
  }
}
