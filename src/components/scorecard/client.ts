/* Browser helpers shared by the two scorecards. */

export type EmailState = "sending" | "sent" | "failed" | "skipped";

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
