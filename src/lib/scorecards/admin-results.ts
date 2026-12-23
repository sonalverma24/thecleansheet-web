/* The scorecard results as the admin page shows them. Server only: it reads people's contact details,
   so call it only after requireAdmin(). */

import { AREAS, QUESTIONS, TIERS } from "./brand-readiness";
import { SHELF_AREAS, SHELF_SCORED, SHELF_TIERS, SKIN, WHO } from "./shelf-score";
import { scorecardTable } from "./store";

export type Audience = "brand" | "shopper";
export const MAX_RESULTS = 1000;

export interface ResultRow {
  id: string; userId: string; email: string; name: string; brand: string; productType: string; phone: string;
  furtherEmails: boolean; source: string; overall: number; tier: string;
  finishedAt: string; callRequestedAt: string | null;
  areas: { name: string; score: number }[];
  answers: { question: string; answer: string }[];
}

export interface Results {
  rows: ResultRow[];
  /** Every finished scorecard, including any beyond the rows loaded. */
  finished: number;
  /** Answered but never signed in. Only counted: these people did not leave us their details on purpose. */
  unclaimed: number;
}

const SHAPE = {
  brand: { areas: AREAS, questions: QUESTIONS, tiers: TIERS },
  shopper: { areas: SHELF_AREAS, questions: [...SHELF_SCORED, WHO, SKIN], tiers: SHELF_TIERS },
};

const text = (v: unknown) => (typeof v === "string" ? v : "");
const record = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;

export function shapeRow(audience: Audience, r: Record<string, unknown>): ResultRow {
  const { areas, questions, tiers } = SHAPE[audience];
  const answers = record(r.answers);
  const scores = record(r.area_scores);
  const tier = text(r.tier);
  return {
    id: text(r.id), userId: text(r.user_id), email: text(r.email), name: text(r.name), brand: text(r.brand),
    productType: text(r.product_type), phone: text(r.phone), furtherEmails: !!r.marketing_consent_at, source: text(r.source),
    overall: Number(r.overall ?? 0), tier: (tiers as Record<string, { name: string }>)[tier]?.name ?? tier,
    finishedAt: text(r.completed_at), callRequestedAt: text(r.call_requested_at) || null,
    areas: areas.flatMap((a) => (typeof scores[a.id] === "number" ? [{ name: a.name, score: scores[a.id] as number }] : [])),
    // An answer whose option has since been reworded away still shows, as its stored value.
    answers: questions.flatMap((q) => {
      const given = text(answers[q.id]);
      return given ? [{ question: q.text, answer: q.options.find((o) => o.value === given)?.label ?? given }] : [];
    }),
  };
}

/** Finished scorecards, newest first. Throws when they can't be read, so the page never shows an error as "no results". */
export async function loadResults(audience: Audience): Promise<Results> {
  const count = () => scorecardTable().select("id", { count: "exact", head: true }).eq("audience", audience);
  const [list, finished, unclaimed] = await Promise.all([
    scorecardTable().select("id, user_id, email, name, brand, product_type, phone, marketing_consent_at, source, answers, area_scores, overall, tier, completed_at, call_requested_at")
      .eq("audience", audience).not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(MAX_RESULTS),
    count().not("completed_at", "is", null),
    count().is("completed_at", null),
  ]);
  const error = list.error ?? finished.error ?? unclaimed.error;
  if (error) throw new Error(error.message);
  return { rows: (list.data ?? []).map((r) => shapeRow(audience, r)), finished: finished.count ?? 0, unclaimed: unclaimed.count ?? 0 };
}
