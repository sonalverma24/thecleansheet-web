/* The Claim Readiness Score: questions, scoring and result text for brands. Pure, so the page, the email and
   the server all work from the same result.

   It scores only what a brand tells us about its own evidence. It is not an assessment, never predicts a
   certification decision, and the score is never adjusted: a serious gap is flagged beside it instead.
   Gate names are the ones on /for-brands (brand-readiness.test.ts fails if they drift apart). */

export const READINESS_PATH = "/for-brands/readiness";

export const READINESS_DISCLAIMER =
  "Based only on your own answers. We have not checked any documents. This is not an assessment and does not predict a certification decision.";

export const PRODUCT_TYPES = ["Skincare", "Sun care", "Haircare", "Body care", "Baby care", "Makeup", "Other"] as const;

export type AreaId = "legal" | "safety" | "manufacturing" | "claims" | "evidence";

export const AREAS: { id: AreaId; name: string }[] = [
  { id: "legal", name: "Legal status" },
  { id: "safety", name: "Formula and product safety" },
  { id: "manufacturing", name: "Manufacturing and traceability" },
  { id: "claims", name: "Claims" },
  { id: "evidence", name: "Evidence and follow-up" },
];

export interface Option { value: string; label: string }

export interface ScoredQuestion {
  id: string;
  area: AreaId;
  text: string;
  options: (Option & { points: 1 | 3 | 5 })[];
  /** What to have on file, shown when the answer leaves a gap. */
  need: string;
  /** The gates on /for-brands that this relates to. */
  gates: string[];
}

const answers = (yes = "Yes, and the document is on file"): ScoredQuestion["options"] => [
  { value: "no", label: "No, or not sure", points: 1 },
  { value: "partly", label: "Partly, or in progress", points: 3 },
  { value: "yes", label: yes, points: 5 },
];

export const SCORED: ScoredQuestion[] = [
  { id: "classification", area: "legal", options: answers(), text: "Have you confirmed how the product is classified in every market where you sell it?", need: "Written confirmation of the product’s classification in each market", gates: ["Product and market classification"] },
  { id: "legality", area: "legal", options: answers(), text: "Has the full formula been checked against current banned and restricted ingredient lists for those markets?", need: "A dated check of the full formula against each market’s banned and restricted lists", gates: ["Formula and ingredient legality"] },
  { id: "safety", area: "safety", options: answers(), text: "Is there a signed safety assessment for the finished product, not only its ingredients?", need: "A signed safety assessment of the finished product", gates: ["Finished-product safety assessment"] },
  { id: "micro", area: "safety", options: answers(), text: "Do you have microbiology and preservative effectiveness results for the final formula?", need: "Microbiology and preservative effectiveness results for the final formula", gates: ["Microbiological quality", "Preservation effectiveness"] },
  { id: "tolerance", area: "safety", options: answers(), text: "Has skin tolerance been tested on the finished product, with people like your intended users?", need: "A skin tolerance report on the finished product, with a panel that matches its users", gates: ["Local tolerance strategy", "Population and exposure overlay"] },
  { id: "gmp", area: "manufacturing", options: answers(), text: "Do you hold current GMP evidence for the site that makes this product?", need: "Current GMP evidence for the manufacturing site", gates: ["Cosmetic GMP"] },
  { id: "batches", area: "manufacturing", options: answers(), text: "Could you produce complete records for three consecutive batches?", need: "Complete records for three consecutive batches", gates: ["Batch identity and release"] },
  { id: "stability", area: "manufacturing", options: answers(), text: "Do you have stability results in the pack you sell?", need: "Stability results in the pack you sell", gates: ["Stability programme", "Packaging compatibility"] },
  { id: "claims-map", area: "claims", options: answers(), text: "Is every claim listed against the specific study or document that supports it?", need: "A list of every claim with the study or document behind it", gates: ["Claim-to-evidence matrix"] },
  { id: "parity", area: "claims", options: answers("Yes, checked and on file"), text: "Do the pack, website, marketplaces and ads make the same claims?", need: "A record showing that the pack, website, marketplaces and ads make the same claims", gates: ["Digital and physical label parity"] },
  { id: "provenance", area: "evidence", options: answers("Yes, on every report"), text: "Do your test reports show the lab, its accreditation scope, the date and the exact product tested?", need: "Test reports that name the lab, its accreditation scope, the date and the exact product", gates: ["Evidence provenance and lab competence"] },
  { id: "surveillance", area: "evidence", options: answers("Yes, on a set schedule"), text: "Do you record complaints and reactions, and review them on a schedule?", need: "A log of complaints and reactions, with a set schedule for going through it", gates: ["Post-market surveillance"] },
];

export interface RoutingQuestion { id: "stage" | "reason" | "count"; text: string; options: Option[] }

export const ROUTING: RoutingQuestion[] = [
  { id: "stage", text: "Where is the product now?", options: [
    { value: "development", label: "In development" },
    { value: "launching", label: "Launching within 6 months" },
    { value: "on-sale", label: "On sale" },
  ] },
  { id: "reason", text: "What is the main reason you’re checking?", options: [
    { value: "launch", label: "Preparing a launch" },
    { value: "retailer", label: "A retailer asked for evidence" },
    { value: "claims", label: "A concern about our claims" },
    { value: "trust", label: "Building trust with shoppers" },
  ] },
  { id: "count", text: "How many products would you want assessed first?", options: [
    { value: "one", label: "1" },
    { value: "few", label: "2 to 5" },
    { value: "many", label: "More than 5" },
    { value: "exploring", label: "Just exploring" },
  ] },
];

export const QUESTIONS: (ScoredQuestion | RoutingQuestion)[] = [...SCORED, ...ROUTING];

export type Answers = Record<string, string>;

/** The answers when every question has one of its own options; otherwise null. Unknown keys are dropped. */
export function parseAnswers(input: unknown): Answers | null {
  if (!input || typeof input !== "object") return null;
  const given = input as Record<string, unknown>;
  const out: Answers = {};
  for (const q of QUESTIONS) {
    const value = Object.hasOwn(given, q.id) ? given[q.id] : undefined;
    if (!q.options.some((o) => o.value === value)) return null;
    out[q.id] = value as string;
  }
  return out;
}

export type TierId = "building" | "closing" | "ready";
export type ActionId = "community" | "call" | "pilot";

export const TIERS: Record<TierId, { name: string; from: number; opening: string; action: ActionId }> = {
  building: { name: "Building the File", from: 0, opening: "Start with the basics. The documents below come first.", action: "community" },
  closing: { name: "Closing Gaps", from: 40, opening: "You have real evidence. The gaps below would raise questions.", action: "call" },
  ready: { name: "Ready to Apply", from: 75, opening: "By your answers, your file looks well prepared. The next step is having it checked.", action: "pilot" },
};

export function tierFor(overall: number): TierId {
  if (overall >= TIERS.ready.from) return "ready";
  return overall >= TIERS.closing.from ? "closing" : "building";
}

/** What to look at first among equally large gaps, by where the product is now. */
const FIX_ORDER: Record<string, string[]> = {
  development: ["legality", "classification", "safety", "micro", "stability", "tolerance", "claims-map", "gmp", "batches", "provenance", "parity", "surveillance"],
  launching: ["legality", "safety", "micro", "classification", "claims-map", "stability", "tolerance", "gmp", "parity", "batches", "provenance", "surveillance"],
  "on-sale": ["legality", "safety", "surveillance", "claims-map", "parity", "micro", "classification", "batches", "stability", "gmp", "tolerance", "provenance"],
};

const REASON_ADVICE: Record<string, string> = {
  launch: "Before a launch, settle legality and safety first. Claims can still be reworded; a formula is harder to change.",
  retailer: "For a retailer, have the documents themselves ready to share, not only a summary of them.",
  claims: "For claims, start by writing down each one beside the study that supports it. The unsupported ones show up quickly.",
  trust: "Shoppers trust what they can check. Evidence you can name and date is the place to start.",
};

/** Problems to settle before anything else, whatever the score. */
const PRIORITY = ["legality", "safety"];

export interface Gap { id: string; need: string; gates: string[]; status: "missing" | "partial"; priority: boolean }

export interface ReadinessResult {
  overall: number;
  tier: TierId;
  areas: { id: AreaId; name: string; score: number }[];
  /** Every gap, the most important first. */
  gaps: Gap[];
  advice: string;
  exploring: boolean;
}

export function scoreReadiness(a: Answers): ReadinessResult {
  const points = (q: ScoredQuestion) => q.options.find((o) => o.value === a[q.id])?.points ?? 1;

  const exact = AREAS.map(({ id, name }) => {
    const qs = SCORED.filter((q) => q.area === id);
    const earned = qs.reduce((sum, q) => sum + points(q), 0);
    return { id, name, score: ((earned - qs.length) / (qs.length * 4)) * 100 };
  });
  const overall = Math.round(exact.reduce((sum, x) => sum + x.score, 0) / exact.length);

  const order = FIX_ORDER[a.stage] ?? FIX_ORDER["on-sale"];
  const gaps = SCORED.filter((q) => points(q) < 5)
    .map((q): Gap => ({
      id: q.id, need: q.need, gates: q.gates,
      status: points(q) === 1 ? "missing" : "partial",
      priority: PRIORITY.includes(q.id) && points(q) === 1,
    }))
    .sort((x, y) =>
      Number(y.priority) - Number(x.priority)
      || Number(y.status === "missing") - Number(x.status === "missing")
      || order.indexOf(x.id) - order.indexOf(y.id));

  return {
    overall,
    tier: tierFor(overall),
    areas: exact.map((x) => ({ ...x, score: Math.round(x.score) })),
    gaps,
    advice: gaps.length > 0 ? REASON_ADVICE[a.reason] ?? "" : "You marked every document as on file. Keep each one current as the formula, pack or claims change.",
    exploring: a.count === "exploring",
  };
}

/** The opening line. A product with an urgent gap is never told that its file is ready. */
export function openingFor(r: ReadinessResult): string {
  if (r.tier === "ready" && r.gaps.some((g) => g.priority)) return "Much of your file looks well prepared, but resolve the first gap below before you apply.";
  if (r.tier === "ready" && r.gaps.length > 0) return "By your answers, most of your file looks well prepared. Closing the gaps below would make it stronger.";
  return TIERS[r.tier].opening;
}
