import { confirmOwnership } from "@/lib/guide-purchases";
import { NO_STORE, paidGuideRequest, refuse } from "@/lib/paid-guide-request";

/* Called after checkout closes. Takes nothing from the browser: asks Razorpay whether this account's order was paid. */
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await paidGuideRequest(params);
  if (ctx instanceof Response) return ctx;
  try {
    return Response.json({ owned: await confirmOwnership(ctx.user.id, ctx.guide.slug) }, { headers: NO_STORE });
  } catch (e) {
    console.error("[paid-guides] confirm", e);
    return refuse("unavailable", 502);
  }
}
