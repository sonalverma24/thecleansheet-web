import { confirmOwnership, orderFor } from "@/lib/guide-purchases";
import { NO_STORE, paidGuideRequest, refuse } from "@/lib/paid-guide-request";
import { razorpayKeyId } from "@/lib/razorpay";

/* Starts a purchase: an order tied to the signed-in account, at the price set on the server. */
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await paidGuideRequest(params);
  if (ctx instanceof Response) return ctx;
  const keyId = razorpayKeyId();
  if (!keyId) return refuse("unavailable", 503);
  try {
    if (await confirmOwnership(ctx.user.id, ctx.guide.slug)) return Response.json({ owned: true }, { headers: NO_STORE });
    const orderId = await orderFor(ctx.user, ctx.guide);
    return Response.json({ owned: false, orderId, keyId, amount: ctx.guide.amount, currency: ctx.guide.currency }, { headers: NO_STORE });
  } catch (e) {
    console.error("[paid-guides] order", e);
    return refuse("unavailable", 502);
  }
}
