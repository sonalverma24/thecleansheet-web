/* Storage and sending shared by the brand and shopper scorecards. Server only.
   Nothing here throws: a database or mail failure is logged and reported, so nobody loses their result to it. */

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const FROM = "The Clean Sheet <hello@thecleansheet.in>";
const REPLY_TO = "hello@thecleansheet.in";
const MAX_RESULT_EMAILS_A_DAY = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Account { id: string; email: string }
/** The details that go with the answers. Who the person is comes from their sign-in, never from the browser. */
export type LeadRow = { audience: "brand" | "shopper"; source: string } & Record<string, unknown>;

export const parseId = (v: unknown): string | null => (typeof v === "string" && UUID.test(v) ? v : null);

export const scorecardTable = () => createAdminClient().from("scorecard_leads");

/** A campaign label from the page's link: plain characters only. */
export const cleanCampaign = (v: unknown) => (typeof v === "string" ? v.replace(/[^A-Za-z0-9 _./-]/g, "").trim().slice(0, 80) : "");

/** The signed-in person, or null. */
export async function account(): Promise<Account | null> {
  try {
    const { data: { user } } = await (await createClient()).auth.getUser();
    return user?.email ? { id: user.id, email: user.email.toLowerCase() } : null;
  } catch (e) {
    console.error("[scorecard] sign-in not read", e);
    return null;
  }
}

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const DAY = 86_400_000;

/** Hold finished answers until the person signs in, which may happen in another browser. Null when they could not be saved. */
export async function saveDraft(row: LeadRow, answers: Record<string, string>): Promise<string | null> {
  try {
    const { data, error } = await scorecardTable().insert({ ...row, answers }).select("id").single();
    if (error) throw new Error(error.message);
    return data.id as string;
  } catch (e) {
    console.error("[scorecard] answers not held", e);
    return null;
  }
}

/** Remove answers nobody signed in for within a week. */
export async function clearOldDrafts(): Promise<void> {
  try {
    const { error } = await scorecardTable().delete().is("user_id", null).is("completed_at", null).lt("created_at", ago(7 * DAY));
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[scorecard] old answers not cleared", e);
  }
}

/** Held answers from the last day that nobody has claimed, or that this person already has. */
export async function loadDraft(id: string, audience: LeadRow["audience"], who: Account): Promise<Record<string, unknown> | null> {
  try {
    const { data, error } = await scorecardTable().select("user_id, answers, name, brand, product_type, phone, marketing_consent_at, source")
      .eq("id", id).eq("audience", audience).gte("created_at", ago(DAY));
    if (error) throw new Error(error.message);
    const row = data[0];
    return row && (row.user_id === null || row.user_id === who.id) ? row : null;
  } catch (e) {
    console.error("[scorecard] held answers not read", e);
    return null;
  }
}

/** This person's latest finished scorecard, leaving out `except`. */
export async function lastResult(audience: LeadRow["audience"], who: Account, except?: string | null) {
  try {
    const { data, error } = await scorecardTable().select("id, overall, answers, completed_at")
      .eq("user_id", who.id).eq("audience", audience).not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(2);
    if (error) throw new Error(error.message);
    const row = data.find((r) => r.id !== except);
    return row ? { overall: row.overall as number, answers: row.answers as Record<string, string>, at: row.completed_at as string } : null;
  } catch (e) {
    console.error("[scorecard] last result not read", e);
    return null;
  }
}

interface Scored { overall: number; tier: string; areas: { id: string; score: number }[] }

/** Save the result to the person's account, on the held row when there is one. "repeat" when they already have this one, so nothing is emailed twice. */
export async function saveCompletion(id: string | null, who: Account, row: LeadRow, answers: Record<string, string>, r: Scored): Promise<{ id: string | null; outcome: "saved" | "repeat" | "unsaved" }> {
  const done = {
    ...row, user_id: who.id, email: who.email, answers, overall: r.overall, tier: r.tier, completed_at: new Date().toISOString(),
    area_scores: Object.fromEntries(r.areas.map((a) => [a.id, a.score])),
  };
  try {
    if (id) {
      // Only an unclaimed row can be taken, so an id alone never changes someone else's result.
      const { data, error } = await scorecardTable().update(done).eq("id", id).eq("audience", row.audience).is("user_id", null).select("id");
      if (error) throw new Error(error.message);
      if (data.length > 0) return { id, outcome: "saved" };
      const { data: mine, error: readError } = await scorecardTable().select("id").eq("id", id).eq("user_id", who.id);
      if (readError) throw new Error(readError.message);
      if (mine.length > 0) return { id, outcome: "repeat" };
    }
    const { data, error } = await scorecardTable().insert(done).select("id").single();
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
    const since = ago(DAY);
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
