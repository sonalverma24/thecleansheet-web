/* The daily cap on NEW analyses per account (owner decision, 2026-12-23).

   A place is taken before the paid work starts and kept only when a new analysis comes back. Saved products, failed searches,
   "which product?" replies and products we do not rate never use one up. Because the place is written first and counted second,
   several searches sent at once cannot get past the cap.

   If the table cannot be read or written (for example, the code is live before the migration), the analysis runs: a fault in the
   counter must never stop the site from working. */

import type { SupabaseClient } from "@supabase/supabase-js";

export const DAILY_NEW_ANALYSES = 5;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** A place still "running" after this was left by a request that died (the route stops at 3 minutes), so it no longer counts. */
const ABANDONED_AFTER_MS = 4 * 60 * 1000;

/** The most recent midnight in India, where the day starts for everyone. */
export function startOfDayIST(now: number): number {
  return Math.floor((now + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

/** What the engine calls around a new analysis. */
export interface NewAnalysisGate {
  /** Asked once, just before the paid work. False: the account has used today's analyses, so nothing is run. */
  start(): Promise<boolean>;
  /** Called when a new analysis has been made. */
  finish(): Promise<void>;
}

/** The four things the cap needs from the database. Each throws on a database error. */
export interface UsageStore {
  add(userId: string): Promise<string>;
  /** Finished places since `dayStart`, plus running ones since `runningSince`. */
  count(userId: string, dayStart: Date, runningSince: Date): Promise<number>;
  markDone(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function usageStore(db: SupabaseClient): UsageStore {
  const table = () => db.from("analysis_usage");
  const check = (error: { message: string } | null) => { if (error) throw new Error(error.message); };
  return {
    async add(userId) {
      const { data, error } = await table().insert({ user_id: userId }).select("id").single();
      check(error);
      return (data as { id: string }).id;
    },
    async count(userId, dayStart, runningSince) {
      const { count, error } = await table()
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", dayStart.toISOString())
        .or(`status.eq.done,created_at.gte.${runningSince.toISOString()}`);
      check(error);
      if (count === null) throw new Error("no count returned");
      return count;
    },
    async markDone(id) { check((await table().update({ status: "done" }).eq("id", id)).error); },
    async remove(id) { check((await table().delete().eq("id", id)).error); },
  };
}

/** The cap for one request. Call `release()` when the request ends, however it ends: it gives the place back unless an analysis was made. */
export function dailyCap(store: UsageStore, userId: string): NewAnalysisGate & { release(): Promise<void> } {
  let id: string | null = null;
  let made = false;
  const release = async () => {
    if (!id || made) return;
    const place = id;
    id = null;
    try { await store.remove(place); } catch (e) { console.error("[analysis-cap] release failed", e); }
  };
  return {
    async start() {
      try {
        id = await store.add(userId);
        const now = Date.now();
        const used = await store.count(userId, new Date(startOfDayIST(now)), new Date(now - ABANDONED_AFTER_MS));
        if (used <= DAILY_NEW_ANALYSES) return true; // `used` includes the place just taken
      } catch (e) {
        console.error("[analysis-cap] could not count, so the analysis is allowed", e);
        return true;
      }
      await release();
      return false;
    },
    async finish() {
      made = true;
      if (!id) return;
      try { await store.markDone(id); } catch (e) { console.error("[analysis-cap] finish failed", e); }
    },
    release,
  };
}
