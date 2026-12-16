import { createHash } from "node:crypto";
import type { PaidGuide } from "@/lib/paid-guides";

/* Tells Meta about a confirmed sale from our server (the Conversions API), so the sale counts even when
   the buyer's browser never reports it: a UPI payment finished in another app, a closed tab, an ad blocker.
   The browser pixel sends the same event with the same event ID ("Purchase-<order id>"), and Meta counts it once.
   Needs META_CAPI_ACCESS_TOKEN (Events Manager > dataset > Settings > Conversions API > Generate access token).
   Without it this does nothing. It never throws: a failed report must not stop a purchase from being recorded. */

const PIXEL_ID = "1864272357580009";
const GRAPH_VERSION = "v21.0";
const SITE = "https://thecleansheet.in";

const sha256 = (s: string) => createHash("sha256").update(s.trim().toLowerCase()).digest("hex");

export async function reportPurchase(input: {
  guide: PaidGuide;
  orderId: string;
  email: string | null;
  userId: string | null;
}): Promise<void> {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) return;
  const { guide, orderId, email, userId } = input;
  const user_data: Record<string, string[]> = {};
  if (email) user_data.em = [sha256(email)];
  if (userId) user_data.external_id = [sha256(userId)];
  const body = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: `Purchase-${orderId}`,
      action_source: "website",
      event_source_url: `${SITE}${guide.href}`,
      user_data,
      custom_data: {
        value: guide.amount / 100,
        currency: guide.currency,
        content_ids: [guide.slug],
        content_name: guide.title.replace(/\.$/, ""),
        content_type: "product",
        num_items: 1,
        order_id: orderId,
      },
    }],
  };
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("[meta-capi] purchase", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("[meta-capi] purchase", e);
  }
}
