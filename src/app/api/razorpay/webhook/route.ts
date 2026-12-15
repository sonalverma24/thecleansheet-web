import { syncOrder } from "@/lib/guide-purchases";
import { validWebhookSignature } from "@/lib/razorpay";

/* Razorpay calls this after a payment or refund, so a purchase is recorded even if the buyer closed the tab.
   The message only says which order to look at; the outcome is read back from Razorpay. An error answer makes Razorpay retry. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!validWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) return Response.json({ error: "bad_signature" }, { status: 400 });
  let orderId: unknown;
  try {
    orderId = JSON.parse(raw)?.payload?.payment?.entity?.order_id;
  } catch {
    return Response.json({ error: "bad_body" }, { status: 400 });
  }
  if (typeof orderId !== "string") return Response.json({ ok: true, ignored: true });
  try {
    return Response.json({ ok: true, ignored: !(await syncOrder(orderId)) });
  } catch (e) {
    console.error("[razorpay] webhook", e);
    return Response.json({ error: "retry" }, { status: 500 });
  }
}
