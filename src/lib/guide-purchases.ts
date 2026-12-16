import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { findPaidGuide, type PaidGuide } from "@/lib/paid-guides";
import { sendGuideEmail } from "@/lib/guide-email";
import { reportPurchase } from "@/lib/meta-capi";
import { capturePayment, createOrder, isLiveMode, orderPayments, RazorpayError, razorpayKeyId } from "@/lib/razorpay";

/* Who has bought which guide. Each row is one Razorpay order, made by our server. Anyone can pay,
   signed in or not. A row becomes "paid" only after Razorpay itself says the full amount was captured
   (nothing the browser sends is trusted), and it then opens the guide for:
   - the account that was signed in when the order was made, if any, and
   - an account whose confirmed email is the email typed at checkout.
   Only the server can read or write the table. */

const TABLE = "guide_purchases";
type Status = "created" | "paid" | "refunded";
type Row = { razorpay_order_id: string; user_id: string | null; email: string | null; guide_slug: string; amount: number; currency: string; status: Status };
const COLUMNS = "razorpay_order_id, user_id, email, guide_slug, amount, currency, status";

const db = () => createAdminClient().from(TABLE);
function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(`guide_purchases: ${error.message}`);
  return data;
}

const normalEmail = (e: string | null | undefined) => (e ? e.trim().toLowerCase() : null);

/** A plausible email address, as typed before paying. */
export function validEmail(e: unknown): string | null {
  const email = typeof e === "string" ? normalEmail(e) : null;
  return email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** An email the account has proved it owns: only then can it open a guide bought with that email. */
function confirmedEmail(user: User): string | null {
  return user.email_confirmed_at ? normalEmail(user.email) : null;
}

/** "so•••@gmail.com": enough for the buyer to recognise, not enough to read someone's address off the page. */
export function maskEmail(email: string | null): string {
  if (!email) return "the email you gave at checkout";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}•••@${domain ?? ""}`;
}

export async function ownsGuide(user: User, slug: string): Promise<boolean> {
  const byAccount = check(await db().select("razorpay_order_id")
    .eq("user_id", user.id).eq("guide_slug", slug).eq("status", "paid").eq("livemode", isLiveMode()).limit(1));
  if ((byAccount ?? []).length > 0) return true;
  const email = confirmedEmail(user);
  if (!email) return false;
  const byEmail = check(await db().select("razorpay_order_id")
    .is("user_id", null).eq("email", email).eq("guide_slug", slug).eq("status", "paid").eq("livemode", isLiveMode()).limit(1)) as { razorpay_order_id: string }[];
  if (!byEmail?.length) return false;
  // Keep it with the account from now on, even if the account's email changes later.
  check(await db().update({ user_id: user.id, updated_at: new Date().toISOString() }).eq("razorpay_order_id", byEmail[0].razorpay_order_id).is("user_id", null));
  return true;
}

/** Ask Razorpay what happened to an order and store it, with the email typed at checkout. */
async function syncRow(row: Row): Promise<Row> {
  const matching = (await orderPayments(row.razorpay_order_id)).filter((p) => p.amount === row.amount && p.currency === row.currency);
  let paid = matching.find((p) => p.status === "captured");
  if (!paid) {
    const authorised = matching.find((p) => p.status === "authorized");
    if (authorised) {
      const captured = await capturePayment(authorised);
      if (captured.status === "captured") paid = { ...captured, email: captured.email ?? authorised.email };
    }
  }
  const payment = paid ?? matching.find((p) => p.status === "refunded");
  if (!payment) return row;
  const next: Row = { ...row, status: paid ? "paid" : "refunded", email: row.email ?? normalEmail(payment.email) };
  const before = row.status;
  if (next.status !== before || next.email !== row.email) {
    // Only the call that moves the row out of its old status gets it back, so the email below goes once.
    const changed = check(await db()
      .update({ status: next.status, email: next.email, razorpay_payment_id: payment.id, updated_at: new Date().toISOString() })
      .eq("razorpay_order_id", row.razorpay_order_id).eq("status", before)
      .select("razorpay_order_id")) as unknown[] | null;
    const guide = findPaidGuide(row.guide_slug);
    const newSale = Boolean(changed?.length && before === "created" && next.status === "paid" && guide);
    if (newSale && guide && isLiveMode()) {
      await reportPurchase({ guide, orderId: row.razorpay_order_id, email: next.email, userId: row.user_id });
    }
    if (newSale && next.email && guide) {
      await sendGuideEmail(guide, next.email, row.razorpay_order_id);
    }
  }
  return next;
}

async function findOrder(orderId: string): Promise<Row | null> {
  return check(await db().select(COLUMNS).eq("razorpay_order_id", orderId).maybeSingle()) as Row | null;
}

/** Webhook side. False when the order is not one of ours (for example another payment button). */
export async function syncOrder(orderId: string): Promise<boolean> {
  const row = await findOrder(orderId);
  if (!row) return false;
  await syncRow(row);
  return true;
}

async function openOrders(userId: string, slug: string): Promise<Row[]> {
  return check(await db().select(COLUMNS)
    .eq("user_id", userId).eq("guide_slug", slug).eq("status", "created").eq("livemode", isLiveMode())
    .order("created_at", { ascending: false }).limit(5)) as Row[];
}

/** The order a visitor who was not signed in made from this browser (remembered in a cookie). */
async function guestOrder(orderId: string | undefined, guide: PaidGuide): Promise<Row | null> {
  if (!orderId) return null;
  const row = await findOrder(orderId);
  const ok = row && row.user_id === null && row.amount === guide.amount && row.currency === guide.currency;
  return ok ? row : null;
}

/** Owned already, or paid for in an order we have not heard back about (a closed tab, a late webhook). */
async function confirmOwnership(user: User, slug: string): Promise<boolean> {
  if (await ownsGuide(user, slug)) return true;
  if (!razorpayKeyId()) return false;
  for (const row of await openOrders(user.id, slug)) {
    if ((await syncRow(row)).status === "paid") return true;
  }
  return false;
}

export type PurchaseState = {
  /** This visitor can read and download the guide. */
  owned: boolean;
  /** This browser paid without being signed in to an account that can open it: the masked checkout email to sign in with. */
  paidAs: string | null;
};

export async function purchaseState(user: User | null, guide: PaidGuide, guestOrderId?: string): Promise<PurchaseState> {
  let guest = await guestOrder(guestOrderId, guide);
  if (guest?.status === "created" && razorpayKeyId()) guest = await syncRow(guest);
  if (user && (await confirmOwnership(user, guide.slug))) return { owned: true, paidAs: null };
  return { owned: false, paidAs: guest?.status === "paid" ? maskEmail(guest.email) : null };
}

/** The order to pay. An unpaid one is reused: Razorpay accepts one payment per order, so a second tab cannot charge twice.
    `guestEmail` is the email a visitor who is not signed in typed before paying: the guide opens for it. */
export async function orderFor(user: User | null, guide: PaidGuide, guestOrderId?: string, guestEmail?: string): Promise<string> {
  const candidates = user ? await openOrders(user.id, guide.slug) : [await guestOrder(guestOrderId, guide)];
  const open = candidates.find((r) => r?.status === "created" && r.amount === guide.amount && r.currency === guide.currency);
  if (open) {
    try {
      await orderPayments(open.razorpay_order_id);
      if (!user && guestEmail && open.email !== guestEmail) {
        check(await db().update({ email: guestEmail, updated_at: new Date().toISOString() })
          .eq("razorpay_order_id", open.razorpay_order_id).eq("status", "created"));
      }
      return open.razorpay_order_id;
    } catch (e) {
      // Razorpay no longer knows this order: make a new one. Anything else is a real failure.
      if (!(e instanceof RazorpayError) || (e.status !== 400 && e.status !== 404)) throw e;
    }
  }
  const notes: Record<string, string> = { guide: guide.slug };
  if (user) notes.user_id = user.id;
  const order = await createOrder({ amount: guide.amount, currency: guide.currency, notes });
  check(await db().insert({
    user_id: user?.id ?? null,
    email: user ? normalEmail(user.email) : (guestEmail ?? null),
    guide_slug: guide.slug,
    razorpay_order_id: order.id,
    amount: guide.amount,
    currency: guide.currency,
    livemode: isLiveMode(),
  }));
  return order.id;
}
