/* What a returning shopper left behind, for the home page: the last few analyses they opened, and when they were last here.

   Kept in the browser's own storage only; nothing is sent to us and no account is needed. Storage can be blocked, full or edited by
   hand, so every read is checked and every failure means "nothing remembered". No rating is kept: it could be out of date by the
   next visit, and the page it links to always shows the current one. */

export type RecentProduct = { slug: string; name: string; brand: string; image: string | null };

export const RECENT_MAX = 4;
const LIST = "tcs-recent";
const LAST = "tcs-last-visit";
const SINCE = "tcs-visit-since"; // this tab's copy of the visit before this one
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,200}$/;

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
export function onRecentChange(f: () => void): () => void {
  listeners.add(f);
  return () => { listeners.delete(f); };
}

const get = (store: "localStorage" | "sessionStorage", key: string): string => {
  try { return window[store].getItem(key) ?? ""; } catch { return ""; }
};
const set = (store: "localStorage" | "sessionStorage", key: string, value: string) => {
  try { window[store].setItem(key, value); } catch { /* not remembered; nothing depends on it */ }
};

export const readRecent = () => get("localStorage", LIST);
export const readSince = () => get("sessionStorage", SINCE);

/** The stored text as products. Anything that is not one of ours (a bad slug, a picture from another site) is dropped. */
export function parseRecent(raw: string): RecentProduct[] {
  let list: unknown;
  try { list = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.flatMap((p) => {
    if (!p || typeof p.slug !== "string" || !SLUG_RE.test(p.slug) || typeof p.name !== "string" || !p.name) return [];
    const image = typeof p.image === "string" && /^\/[^/\\]/.test(p.image) ? p.image : null;
    return [{ slug: p.slug, name: p.name.slice(0, 200), brand: typeof p.brand === "string" ? p.brand.slice(0, 80) : "", image }];
  }).slice(0, RECENT_MAX);
}

export function saveRecent(list: RecentProduct[]) {
  set("localStorage", LIST, JSON.stringify(list.slice(0, RECENT_MAX)));
  changed();
}

/** Puts a product first in the list. Opening it again moves it up; it is never listed twice. */
export function rememberProduct(p: RecentProduct) {
  saveRecent([p, ...parseRecent(readRecent()).filter((q) => q.slug !== p.slug)]);
}

/** Once per tab: keeps the time of the visit before this one, then records this one. */
export function startVisit(now = Date.now()) {
  if (readSince()) return;
  set("sessionStorage", SINCE, get("localStorage", LAST) || "first");
  set("localStorage", LAST, String(now));
  changed();
}

/** How many analyses are dated after the last visit. 0 on a first visit. */
export function newSince(times: number[], since: string, now = Date.now()): number {
  const from = Number(since);
  return from > 0 ? times.filter((t) => t > from && t <= now).length : 0;
}
