import { orderFor, purchaseState, validEmail } from "@/lib/guide-purchases";
import { guestOrderCookie, guestOrderSetCookie, NO_STORE, paidGuideRequest, readCookie, refuse } from "@/lib/paid-guide-request";
import { razorpayKeyId } from "@/lib/razorpay";

/* Starts a purchase at the price set on the server. No account is needed: an order made while signed in
   belongs to that account, and every paid order also opens for whoever signs in with the checkout email. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await paidGuideRequest(params);
  if (ctx instanceof Response) return ctx;
  const { guide, user } = ctx;
  const keyId = razorpayKeyId();
  if (!keyId) return refuse("unavailable", 503);
  const guestOrderId = readCookie(req, guestOrderCookie(guide.slug));
  const body = await req.json().catch(() => ({}));
  try {
    const state = await purchaseState(user, guide, guestOrderId);
    if (state.owned || state.paidAs !== null) return Response.json({ ...state }, { headers: NO_STORE });
    // Without an account, the email to open the guide with is asked for first (Razorpay checkout may not ask for one).
    const guestEmail = user ? undefined : validEmail(body?.email);
    if (!user && !guestEmail) return refuse("email_required", 400);
    const orderId = await orderFor(user, guide, guestOrderId, guestEmail ?? undefined);
    const headers: Record<string, string> = { ...NO_STORE };
    if (!user) headers["Set-Cookie"] = guestOrderSetCookie(guide.slug, orderId);
    return Response.json(
      { owned: false, paidAs: null, orderId, keyId, amount: guide.amount, currency: guide.currency, email: user?.email ?? guestEmail ?? "" },
      { headers },
    );
  } catch (e) {
    console.error("[paid-guides] order", e);
    return refuse("unavailable", 502);
  }
}
