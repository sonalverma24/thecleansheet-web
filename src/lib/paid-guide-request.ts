import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { findPaidGuide, type PaidGuide } from "@/lib/paid-guides";

export const NO_STORE = { "Cache-Control": "private, no-store" };

export function refuse(error: string, status: number): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** The cookie that remembers the order a visitor who was not signed in made, so this browser can pick it up after paying. */
export const guestOrderCookie = (slug: string) => `guide_order_${slug}`;

export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

export function guestOrderSetCookie(slug: string, orderId: string): string {
  return `${guestOrderCookie(slug)}=${encodeURIComponent(orderId)}; Path=/; Max-Age=${60 * 60 * 24 * 30}; HttpOnly; Secure; SameSite=Lax`;
}

/** The checks every paid-guide route starts with: a guide we sell, and the account if someone is signed in. */
export async function paidGuideRequest(params: Promise<{ slug: string }>): Promise<{ guide: PaidGuide; user: User | null } | Response> {
  const guide = findPaidGuide((await params).slug);
  if (!guide) return refuse("not_found", 404);
  const { data } = await (await createClient()).auth.getUser();
  return { guide, user: data.user ?? null };
}
