import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PaidGuide } from "@/lib/paid-guides";
import { capturePayment, createOrder, isLiveMode, orderPayments, RazorpayError, razorpayKeyId } from "@/lib/razorpay";

/* Who has bought which guide. Each row is one Razorpay order, made by our server for one signed-in
   account. Only the server can read or write the table, and a row becomes "paid" only after Razorpay
   itself says the full amount was captured: nothing the browser sends is trusted. */

const TABLE = "guide_purchases";
type Row = { razorpay_order_id: string; amount: number; currency: string; status: "created" | "paid" | "refunded" };
const COLUMNS = "razorpay_order_id, amount, currency, status";

export async function ownsGuide(userId: string, slug: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from(TABLE).select("razorpay_order_id")
    .eq("user_id", userId).eq("guide_slug", slug).eq("status", "paid").eq("livemode", isLiveMode())
    .limit(1);
  if (error) throw new Error(`guide_purchases: ${error.message}`);
  return data.length > 0;
}

/** Ask Razorpay what happened to an order and store it. */
async function syncRow(row: Row): Promise<Row["status"]> {
  const matching = (await orderPayments(row.razorpay_order_id)).filter((p) => p.amount === row.amount && p.currency === row.currency);
  let paid = matching.find((p) => p.status === "captured");
  if (!paid) {
    const authorised = matching.find((p) => p.status === "authorized");
    if (authorised) {
      const captured = await capturePayment(authorised);
      if (captured.status === "captured") paid = captured;
    }
  }
  const payment = paid ?? matching.find((p) => p.status === "refunded");
  if (!payment) return row.status;
  const status = paid ? "paid" : "refunded";
  if (status !== row.status) {
    const { error } = await createAdminClient()
      .from(TABLE)
      .update({ status, razorpay_payment_id: payment.id, updated_at: new Date().toISOString() })
      .eq("razorpay_order_id", row.razorpay_order_id);
    if (error) throw new Error(`guide_purchases: ${error.message}`);
  }
  return status;
}

/** Webhook side. False when the order is not one of ours (for example another payment button). */
export async function syncOrder(orderId: string): Promise<boolean> {
  const { data, error } = await createAdminClient().from(TABLE).select(COLUMNS).eq("razorpay_order_id", orderId).maybeSingle();
  if (error) throw new Error(`guide_purchases: ${error.message}`);
  if (!data) return false;
  await syncRow(data as Row);
  return true;
}

async function openOrders(userId: string, slug: string): Promise<Row[]> {
  const { data, error } = await createAdminClient()
    .from(TABLE).select(COLUMNS)
    .eq("user_id", userId).eq("guide_slug", slug).eq("status", "created").eq("livemode", isLiveMode())
    .order("created_at", { ascending: false }).limit(5);
  if (error) throw new Error(`guide_purchases: ${error.message}`);
  return data as Row[];
}

/** Owned already, or paid for in an order we have not heard back about (a closed tab, a late webhook). */
export async function confirmOwnership(userId: string, slug: string): Promise<boolean> {
  if (await ownsGuide(userId, slug)) return true;
  if (!razorpayKeyId()) return false;
  for (const row of await openOrders(userId, slug)) {
    if ((await syncRow(row)) === "paid") return true;
  }
  return false;
}

/** The order to pay. An unpaid one is reused: Razorpay accepts one payment per order, so a second tab cannot charge twice. */
export async function orderFor(user: User, guide: PaidGuide): Promise<string> {
  const open = (await openOrders(user.id, guide.slug)).find((r) => r.amount === guide.amount && r.currency === guide.currency);
  if (open) {
    try {
      await orderPayments(open.razorpay_order_id);
      return open.razorpay_order_id;
    } catch (e) {
      // Razorpay no longer knows this order: make a new one. Anything else is a real failure.
      if (!(e instanceof RazorpayError) || (e.status !== 400 && e.status !== 404)) throw e;
    }
  }
  const order = await createOrder({ amount: guide.amount, currency: guide.currency, notes: { guide: guide.slug, user_id: user.id } });
  const { error } = await createAdminClient().from(TABLE).insert({
    user_id: user.id,
    email: user.email ?? null,
    guide_slug: guide.slug,
    razorpay_order_id: order.id,
    amount: guide.amount,
    currency: guide.currency,
    livemode: isLiveMode(),
  });
  if (error) throw new Error(`guide_purchases: ${error.message}`);
  return order.id;
}
