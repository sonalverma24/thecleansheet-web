import { createHmac, timingSafeEqual } from "node:crypto";

/* Server-side Razorpay calls. Never import from a client component: it uses the secret key. */

const API = "https://api.razorpay.com/v1";

/** `email` is what the buyer typed at checkout. */
export type RazorpayPayment = { id: string; amount: number; currency: string; status: string; email?: string | null };

export class RazorpayError extends Error {
  constructor(readonly status: number) {
    super(`Razorpay answered ${status}`);
  }
}

export function razorpayKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? process.env.RAZORPAY_KEY_ID : null;
}

/** Live and test payments are kept apart, so a test payment never unlocks a guide on the live site. */
export function isLiveMode(): boolean {
  return razorpayKeyId()?.startsWith("rzp_live_") ?? false;
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`${API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new RazorpayError(res.status);
  return (await res.json()) as T;
}

export function createOrder(input: { amount: number; currency: string; notes: Record<string, string> }) {
  return call<{ id: string }>("/orders", { ...input, payment_capture: true });
}

export async function orderPayments(orderId: string): Promise<RazorpayPayment[]> {
  return (await call<{ items: RazorpayPayment[] }>(`/orders/${encodeURIComponent(orderId)}/payments`)).items;
}

export function capturePayment(p: RazorpayPayment) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(p.id)}/capture`, { amount: p.amount, currency: p.currency });
}

export function validWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
