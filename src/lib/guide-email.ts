import { PAID_GUIDES_BUCKET, type PaidGuide } from "@/lib/paid-guides";
import { createAdminClient } from "@/lib/supabase/admin";

/* The email a buyer gets once their payment is confirmed, with the guide attached. It is a copy for
   their convenience: the guide page stays the way to open it, so a failed email never blocks access.
   Sent through Resend. The sender's domain must be verified in Resend (GUIDE_EMAIL_FROM overrides it). */

const SITE = "https://thecleansheet.in";
const DEFAULT_FROM = "The Clean Sheet <hello@thecleansheet.in>";

/* Brand: teal #248179, ink #262525, soft teal #EDF8F7, grey #767373; Cooper BT for headings where the
   mail app loads web fonts (Apple Mail, iOS), Georgia elsewhere. Built with tables and inline styles so it
   holds up in Gmail and Outlook. Images are on the site, in /public/email, as PNG and JPEG. */
const TEAL = "#248179";
const INK = "#262525";
const GREY = "#767373";
const DISPLAY = "'Cooper BT', Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

/** The email body. `base` is where the images and links point (the live site, or a local server for a preview). */
export function guideEmailHtml(guide: PaidGuide, base = SITE): string {
  const name = guide.title.replace(/\.$/, "");
  const page = `${base}${guide.href}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Your guide: ${name}</title>
<style>
  @font-face { font-family: 'Cooper BT'; font-weight: 300; src: url('${SITE}/fonts/CooperBTW01-Light.woff2') format('woff2'); }
  @media (max-width: 620px) { .card { border-radius: 0 !important; } .pad { padding-left: 24px !important; padding-right: 24px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:#F4F8F7;">
<div style="display:none;max-height:0;overflow:hidden;">Your copy of ${name} is attached. Read it online any time, too.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F8F7;">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:24px;overflow:hidden;">

    <tr><td class="pad" style="padding:28px 40px 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="vertical-align:middle;"><img src="${base}/email/logo.png" width="44" height="44" alt="" style="display:block;border-radius:50%;"></td>
        <td style="vertical-align:middle;padding-left:12px;">
          <div style="font-family:${DISPLAY};font-size:20px;line-height:1.1;color:${INK};">The Clean Sheet</div>
          <div style="font-family:${SANS};font-size:9px;letter-spacing:1.6px;text-transform:uppercase;color:${TEAL};padding-top:3px;">Independent standard &amp; verification</div>
        </td>
      </tr></table>
    </td></tr>

    <tr><td style="background:#EDF8F7;padding:36px 24px 0;text-align:center;">
      <div style="font-family:${SANS};font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:${TEAL};">Your guide is here</div>
      <div style="font-family:${DISPLAY};font-weight:300;font-size:40px;line-height:1.05;color:${INK};padding-top:10px;">${guide.title}</div>
      <div style="font-family:${SANS};font-size:16px;line-height:1.5;color:${GREY};padding-top:8px;">${guide.subtitle}</div>
      <img src="${base}/email/little-labels-cover.jpg" width="200" alt="The cover of ${name}" style="display:block;margin:28px auto 0;width:200px;height:auto;border-radius:12px 12px 0 0;box-shadow:0 10px 30px rgba(36,129,121,0.18);">
    </td></tr>

    <tr><td class="pad" style="padding:36px 40px 8px;font-family:${SANS};font-size:16px;line-height:1.65;color:${INK};">
      <p style="margin:0 0 16px;">Thank you for buying ${name}.</p>
      <p style="margin:0 0 16px;"><strong>Your PDF is attached to this email.</strong> Download it to keep a copy and to fill in the worksheets.</p>
      <p style="margin:0 0 24px;">You can also read it online at any time. Sign in on the guide’s page with this email address.</p>
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:${TEAL};">
        <a href="${page}" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;color:#ffffff;text-decoration:none;border-radius:12px;">Read it online</a>
      </td></tr></table>
    </td></tr>

    <tr><td class="pad" style="padding:28px 40px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid rgba(40,40,40,0.1);">
        <tr><td style="padding-top:24px;font-family:${DISPLAY};font-weight:300;font-size:22px;color:${INK};">Where to start</td></tr>
        <tr><td style="padding-top:10px;font-family:${SANS};font-size:15px;line-height:1.6;color:${GREY};">
          <span style="color:${TEAL};">01</span>&nbsp; Read Module 1, “What does my baby really need?”. It takes about 4 minutes.<br>
          <span style="color:${TEAL};">02</span>&nbsp; Open the shopping checklist before your next baby care purchase.<br>
          <span style="color:${TEAL};">03</span>&nbsp; Fill in the worksheets in any PDF app as you go.
        </td></tr>
      </table>
    </td></tr>

    <tr><td class="pad" style="padding:32px 40px 36px;font-family:${SANS};font-size:15px;line-height:1.6;color:${INK};">
      Questions? Just reply to this email.<br>
      <span style="font-family:${DISPLAY};font-size:18px;">The Clean Sheet</span>
    </td></tr>
  </table>

  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
    <tr><td style="padding:20px 24px;text-align:center;font-family:${SANS};font-size:12px;line-height:1.6;color:#8E8B8B;">
      You’re getting this because this email address was used to buy ${name} on <a href="${base}" style="color:#8E8B8B;">thecleansheet.in</a>.
      The guide is for your own use; please don’t share or resell it.<br>
      <a href="${base}/refund-policy" style="color:#8E8B8B;">Refund policy</a> &nbsp;·&nbsp; <a href="mailto:hello@thecleansheet.in" style="color:#8E8B8B;">hello@thecleansheet.in</a> &nbsp;·&nbsp; The Clean Sheet™, Gurugram, India
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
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
        html: guideEmailHtml(guide),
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
