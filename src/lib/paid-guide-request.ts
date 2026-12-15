import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { findPaidGuide, type PaidGuide } from "@/lib/paid-guides";

export const NO_STORE = { "Cache-Control": "private, no-store" };

export function refuse(error: string, status: number): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** The checks every paid-guide route starts with: a guide we sell, and a signed-in account. */
export async function paidGuideRequest(params: Promise<{ slug: string }>): Promise<{ guide: PaidGuide; user: User } | Response> {
  const guide = findPaidGuide((await params).slug);
  if (!guide) return refuse("not_found", 404);
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) return refuse("signin_required", 401);
  return { guide, user: data.user };
}
