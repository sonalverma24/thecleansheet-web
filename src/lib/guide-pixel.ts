import type { PaidGuide } from "@/lib/paid-guides";

/* Meta Pixel events for paid guides, sent from the buyer's browser.
   eventID is "<event>-<Razorpay order id>", so Meta counts a sale once however many times it is reported.

   A payment is often confirmed after the checkout page has lost track of it: UPI finishes in another app,
   or the tab is closed and the payment is confirmed later. So the order id is kept in this browser when
   checkout opens, and the Purchase is sent the next time this browser sees the guide as bought. */

type FbqWindow = Window & { fbq?: (...args: unknown[]) => void };

const pendingKey = (guide: PaidGuide) => `tcs:pending-purchase:${guide.slug}`;

export function pixel(event: "InitiateCheckout" | "Purchase", guide: PaidGuide, orderId: string): boolean {
  const fbq = (window as FbqWindow).fbq;
  if (!fbq) return false;
  try {
    fbq(
      "track",
      event,
      {
        value: guide.amount / 100,
        currency: guide.currency,
        content_ids: [guide.slug],
        content_name: guide.title.replace(/\.$/, ""),
        content_type: "product",
        num_items: 1,
      },
      { eventID: `${event}-${orderId}` },
    );
    return true;
  } catch {
    return false; /* pixel blocked */
  }
}

/** Checkout is opening for this order: remember it until its Purchase has been sent. */
export function rememberCheckout(guide: PaidGuide, orderId: string) {
  try {
    localStorage.setItem(pendingKey(guide), orderId);
  } catch {
    /* storage unavailable */
  }
}

/** The guide is bought: send Purchase for the order this browser checked out, once. */
export function reportPurchase(guide: PaidGuide, orderId?: string): boolean {
  let id = orderId;
  try {
    id ??= localStorage.getItem(pendingKey(guide)) ?? undefined;
  } catch {
    /* storage unavailable */
  }
  if (!id || !pixel("Purchase", guide, id)) return false;
  try {
    localStorage.removeItem(pendingKey(guide));
  } catch {
    /* storage unavailable */
  }
  return true;
}
