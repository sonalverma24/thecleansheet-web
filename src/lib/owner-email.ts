/* Emails the site sends to the owner: contact messages, guide downloads, newsletter sign-ups and the waitlist.

   They go out from our own domain, which must be verified in Resend, like the paid-guide and scorecard emails. Resend's shared
   onboarding@resend.dev address delivers only to the address that owns the Resend account and refuses the rest with a 403.

   Returns whether Resend accepted the email, and logs why when it did not, so a refusal is never silent. */

export const SITE_FROM = "The Clean Sheet <hello@thecleansheet.in>";
export const OWNER_EMAIL = "sonal@thecleansheet.in";

export async function emailOwner(tag: string, message: { subject: string; html: string; reply_to?: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error(`[${tag}] RESEND_API_KEY is not set; email not sent`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from: SITE_FROM, to: OWNER_EMAIL, ...message }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return true;
  } catch (e) {
    console.error(`[${tag}] email not sent`, e instanceof Error ? e.message : e);
    return false;
  }
}
