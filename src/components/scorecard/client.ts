/* Browser helpers shared by the two scorecards. */

export type EmailState = "sending" | "sent" | "failed" | "earlier";
export type Answers = Record<string, string>;
export interface Pending<L> { id: string | null; answers: Answers; lead: L; at: number }

const DAY = 86_400_000;

export async function postJson(path: string, body: unknown) {
  const res = await fetch(`/api/scorecard/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/** Which campaign brought them here, from the link's own labels. */
export function campaign(): string {
  const p = new URLSearchParams(window.location.search);
  return ["utm_source", "utm_medium", "utm_campaign"].map((k) => p.get(k)).filter(Boolean).join(" / ");
}

/* Finished answers waiting for a sign-in, kept in this browser for a day. Storage can be blocked, so nothing depends on it. */
const key = (audience: string) => `tcs_scorecard_${audience}`;

export function keep(audience: string, pending: Pending<unknown>) {
  try { localStorage.setItem(key(audience), JSON.stringify(pending)); } catch {}
}
export function forget(audience: string) {
  try { localStorage.removeItem(key(audience)); } catch {}
}
export function kept<L>(audience: string): Pending<L> | null {
  try {
    const p = JSON.parse(localStorage.getItem(key(audience)) ?? "null") as Pending<L> | null;
    if (p && p.answers && Date.now() - p.at < DAY) return p;
  } catch {}
  forget(audience);
  return null;
}
