import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAILY_NEW_ANALYSES, dailyCap, startOfDayIST, type UsageStore } from "@/lib/analysis-cap";

/** A table in memory that counts the way the real query does. */
function fakeStore() {
  const rows = new Map<string, { user: string; done: boolean; at: number }>();
  let n = 0;
  const store: UsageStore = {
    add: async (user) => { const id = `r${++n}`; rows.set(id, { user, done: false, at: Date.now() }); return id; },
    count: async (user, day, running) => [...rows.values()].filter((r) => r.user === user && r.at >= day.getTime() && (r.done || r.at >= running.getTime())).length,
    markDone: async (id) => { rows.get(id)!.done = true; },
    remove: async (id) => { rows.delete(id); },
  };
  return { store, rows };
}

/** One request that makes a new analysis (or, with made false, one that ends without one). */
async function request(store: UsageStore, user = "u1", made = true) {
  const cap = dailyCap(store, user);
  const allowed = await cap.start();
  if (allowed && made) await cap.finish();
  await cap.release();
  return allowed;
}

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-23T10:00:00Z")); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("the daily cap", () => {
  it("allows five new analyses, refuses the sixth, and leaves other accounts alone", async () => {
    const { store, rows } = fakeStore();
    for (let i = 0; i < DAILY_NEW_ANALYSES; i++) expect(await request(store)).toBe(true);
    expect(await request(store)).toBe(false);
    expect(rows.size).toBe(5); // the refused one left nothing behind
    expect(await request(store, "u2")).toBe(true);
  });

  it("starts again at midnight in India, not in London", async () => {
    expect(new Date(startOfDayIST(Date.parse("2026-12-23T18:29:59Z"))).toISOString()).toBe("2026-12-22T18:30:00.000Z");
    expect(new Date(startOfDayIST(Date.parse("2026-12-23T18:30:00Z"))).toISOString()).toBe("2026-12-23T18:30:00.000Z");
    const { store } = fakeStore();
    for (let i = 0; i < 5; i++) await request(store);
    vi.setSystemTime(new Date("2026-12-23T18:29:00Z"));
    expect(await request(store)).toBe(false);
    vi.setSystemTime(new Date("2026-12-23T18:31:00Z"));
    expect(await request(store)).toBe(true);
  });

  it("does not count a search that made no analysis", async () => {
    const { store, rows } = fakeStore();
    for (let i = 0; i < 10; i++) expect(await request(store, "u1", false)).toBe(true);
    expect(rows.size).toBe(0);
  });

  it("never lets searches sent at once past the cap", async () => {
    const { store } = fakeStore();
    const caps = Array.from({ length: 12 }, () => dailyCap(store, "u1"));
    const allowed = (await Promise.all(caps.map((c) => c.start()))).filter(Boolean).length;
    expect(allowed).toBeLessThanOrEqual(DAILY_NEW_ANALYSES);
  });

  it("stops counting a place whose request died", async () => {
    const { store } = fakeStore();
    for (let i = 0; i < 5; i++) await dailyCap(store, "u1").start();
    expect(await request(store)).toBe(false);
    vi.setSystemTime(Date.now() + 5 * 60 * 1000);
    expect(await request(store)).toBe(true);
  });

  it("allows the analysis when the table cannot be used", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fail = async () => { throw new Error("relation does not exist"); };
    expect(await request({ add: fail, count: fail, markDone: fail, remove: fail })).toBe(true);
    const { store } = fakeStore();
    expect(await request({ ...store, count: fail })).toBe(true);
  });
});
