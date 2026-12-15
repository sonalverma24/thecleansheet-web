import { purchaseState } from "@/lib/guide-purchases";
import { guestOrderCookie, NO_STORE, paidGuideRequest, readCookie, refuse } from "@/lib/paid-guide-request";

/* Called after checkout closes. Takes nothing from the browser but its own order cookie: asks Razorpay whether the order was paid. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await paidGuideRequest(params);
  if (ctx instanceof Response) return ctx;
  try {
    const state = await purchaseState(ctx.user, ctx.guide, readCookie(req, guestOrderCookie(ctx.guide.slug)));
    return Response.json(state, { headers: NO_STORE });
  } catch (e) {
    console.error("[paid-guides] confirm", e);
    return refuse("unavailable", 502);
  }
}
