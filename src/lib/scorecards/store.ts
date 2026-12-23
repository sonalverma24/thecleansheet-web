/* Storage and sending shared by the brand and shopper scorecards. Server only.
   Nothing here throws: a database or mail failure is logged and reported, so nobody loses their result to it. */

import { createAdminClient } from "@/lib/supabase/admin";

const FROM = "The Clean Sheet <hello@thecleansheet.in>";
const REPLY_TO = "hello@thecleansheet.in";
const MAX_RESULT_EMAILS_A_DAY = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LeadRow = { audience: "brand" | "shopper"; email: string } & Record<string, unknown>;

export const parseId = (v: unknown): string | null => (typeof v === "string" && UUID.test(v) ? v : null);

export const scorecardTable = () => createAdminClient().from("scorecard_leads");

/** A campaign label from the page's link: plain characters only. */
export const cleanCampaign = (v: unknown) => (typeof v === "string" ? v.replace(/[^A-Za-z0-9 _./-]/g, "").trim().slice(0, 80) : "");

/** Keep the details when the scorecard is started. Null when it could not be saved. */
export async function saveStart(row: LeadRow): Promise<string | null> {
  try {
    const { data, error } = await scorecardTable().insert(row).select("id").single();
    if (error) throw new Error(error.message);
    return data.id as string;
  } catch (e) {
    console.error("[scorecard] start not saved", e);
    return null;
  }
}

interface Scored { overall: number; tier: string; areas: { id: string; score: number }[] }

/** Save the result, on the row made at the start when there is one. "repeat" when this scorecard was already completed, so nothing is emailed twice. */
export async function saveCompletion(id: string | null, row: LeadRow, answers: Record<string, string>, r: Scored): Promise<{ id: string | null; outcome: "saved" | "repeat" | "unsaved" }> {
  const done = {
    answers, overall: r.overall, tier: r.tier, completed_at: new Date().toISOString(),
    area_scores: Object.fromEntries(r.areas.map((a) => [a.id, a.score])),
  };
  try {
    if (id) {
      // The email must match too, so an id alone cannot be used to change someone's row.
      const { data, error } = await scorecardTable().update(done).eq("id", id).eq("email", row.email).is("completed_at", null).select("id");
      if (error) throw new Error(error.message);
      if (data.length > 0) return { id, outcome: "saved" };
      const { data: existing, error: readError } = await scorecardTable().select("id").eq("id", id).eq("email", row.email);
      if (readError) throw new Error(readError.message);
      if (existing.length > 0) return { id, outcome: "repeat" };
    }
    const { data, error } = await scorecardTable().insert({ ...row, ...done }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: data.id as string, outcome: "saved" };
  } catch (e) {
    console.error("[scorecard] completion not saved", e);
    return { id: null, outcome: "unsaved" };
  }
}

/** Has this address had its share of result emails today? Stops the form being used to flood someone. */
export async function overDailyLimit(email: string): Promise<boolean> {
  try {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count, error } = await scorecardTable().select("id", { count: "exact", head: true }).eq("email", email).gte("completed_at", since);
    if (error) throw new Error(error.message);
    return (count ?? 0) > MAX_RESULT_EMAILS_A_DAY;
  } catch {
    return false;
  }
}

export async function send(message: Record<string, unknown>, key?: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[scorecard] RESEND_API_KEY is not set; email not sent");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}`, ...(key ? { "Idempotency-Key": key } : {}) },
      body: JSON.stringify({ from: FROM, reply_to: REPLY_TO, ...message }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return true;
  } catch (e) {
    console.error("[scorecard] email not sent", e);
    return false;
  }
}
