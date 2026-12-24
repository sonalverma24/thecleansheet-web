/* ────────────────────────────────────────────────────────────────
   One claim's verdict, and the Claims evidence row built from all of them. Pure.

   Before 2026-12-02 a claim was "Publicly supported" whenever the model called it low risk, with no evidence asked for: "AWARD-WINNING" and
   "Suitable for 16+" were supported while their own reason said nothing backed them. And the Claims evidence row took its colour from a score the
   model wrote (scores.claimEvidence), not from these verdicts, so the colour and the claims shown beside it could disagree (owner audit, 2026-12-01).

   Now "Publicly supported" needs evidence: a test on the finished product (evidence level 4 or more; 6 or more for a very-high-risk promise such as
   "reduces wrinkles"), or, for what the ingredient list itself can settle, the verified list: a "free from X" claim whose list names no X, and a
   "formulated with X" claim whose list names X. The Claims evidence row is these verdicts over every claim (not only the ten the page lists):
   supported counts 1, needs proof ½, not supported 0 (owner decision, 2026-12-02).

   "Ingredient-supported" (owner decision, 2026-12-23): an everyday claim with no test found, whose ingredients are on the verified list
   (ingredient-support.ts). SPF, PA, tested, vegan and similar claims are settled by test-evidence.ts (owner decision, 2026-12-24). It counts ½, the same as needs proof, so moving between the two never changes a rating.
──────────────────────────────────────────────────────────────── */

import type { ClaimAnalysis, ClaimRiskLevel, ProductReview } from "@/lib/product-review-types";
import type { ClaimsCheckItem } from "@/data/brands/types";
import { evidenceForReview } from "@/lib/review-verifier";
import { isSourceBackedInci } from "@/lib/inci-source-backing";
import { reviewInciList } from "@/lib/review-inci";
import { inciContainsConcept, resolveConcepts } from "@/lib/ingredient-intel";
import { MAX_LEVEL_STATED, dropRepeats, flagStatedTest, specialistItems } from "@/lib/test-evidence";
import { ingredientSupport } from "@/lib/ingredient-support";
import { contradictions, excludedConcepts } from "@/lib/analyser-x/claimflags";

/** Whether a claim's support is the formula's make-up ("the presence of", "contains", "incorporates", "formulated with"), not a test or the brand's own proof. */
export function restsOnFormula(note: string | null | undefined): boolean {
  return /\b(?:presence of|contains?|containing|incorporat(?:es?|ing)|formulated with|(?:formula|product) (?:has|includes|uses))\b/i.test(note ?? "");
}

/** The evidence level a claim needs to be publicly supported, by how hard it is to substantiate (claims-context.ts, the ladder): a test on the finished
    product (4) for most claims, a clinical or instrumental study (6) for the very-high-risk ones. A red-flag claim is never supported. */
export const LEVEL_NEEDED: Record<ClaimRiskLevel, number> = { low: 4, medium: 4, high: 4, "very-high": 6, "red-flag": Infinity };

const FRAGRANCE_FREE = /\b(?:fragrance|parfum|perfume|aroma)[\s-]*free\b|\b(?:no|without)\b[^.;]{0,50}\b(?:fragrance|parfum|perfume|aroma)\b|\bfree from\b[^.;]{0,50}\b(?:fragrance|parfum|perfume|aroma)\b/i;
/** "Formulated with X", "infused with X", "contains X": a claim about what is in the formula, which the list settles. */
const CONTAINS = /\b(?:formulated|infused|enriched|packed|loaded|powered|made|blended|crafted)\s+with\b|\bcontains?\b|\bcontaining\b/i;
/** A claim that also promises a result is about the result, which the list does not settle. */
/** Free-from wording no ingredient list can settle: "harsh chemicals", "toxins", "nasties". */
const VAGUE_FREE_FROM = /\b(?:harsh|harmful|toxic|toxins?|nasties|nasty|chemicals?)\b/i;
const PROMISES_RESULT = /\b(?:reduc|fad|brighten|repair|heal|control|treat|prevent|boost|improv|clear|remov|lighten|firm|tighten|smooth|plump|protect|strengthen|soothe|calm|hydrat|moistur|nourish|lock|restor|renew|even)/i;

const short = (t: string): string => (t.length > 90 ? t.slice(0, 90).replace(/\s+\S*$/, "") + "…" : t);
const joinAnd = (xs: string[]): string => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** The lines the page shows for one claim: usually one; two when it gives both an SPF and a PA. `ingredients` is the review's list (reviewInciList). */
export function claimItems(c: ClaimAnalysis, review: ProductReview, ingredients: string[]): ClaimsCheckItem[] {
  const special = FRAGRANCE_FREE.test(c.text) ? null : specialistItems(c, review, ingredients, isSourceBackedInci(review, ingredients));
  // What is left of a claim after its SPF and PA carries the flag only if it still speaks of the test ("5% Niacinamide Gel Sunscreen" does not).
  const restVerdict = (rest: string): ClaimsCheckItem => {
    const item = generalVerdict({ ...c, text: rest }, review, ingredients);
    return /\bin[- ]?vivo\b/i.test(rest) ? flagStatedTest(item, review) : item;
  };
  return special ? special.map((s) => ("rest" in s ? restVerdict(s.rest) : s)) : [flagStatedTest(generalVerdict(c, review, ingredients), review)];
}

/** The half of a claim still without proof, when the page ticks its other half: "the blue light part". Null when the whole claim stands or falls together. */
export function unprovenPart(claimText: string, review: ProductReview): string | null {
  const c = (review.claimMap ?? []).find((x) => x.text === claimText);
  const items = c ? claimItems(c, review, reviewInciList(review)) : [];
  if (!items.some((i) => i.decision === "Publicly supported")) return null;
  const parts = items.filter((i) => i.decision === "Needs proof").map((i) => i.claim.match(/\((the [^()]+ part)\)$/)?.[1]);
  return parts.length === 1 && parts[0] ? parts[0] : null;
}

/** The first line for a claim. */
export const claimVerdict = (c: ClaimAnalysis, review: ProductReview, ingredients: string[]): ClaimsCheckItem => claimItems(c, review, ingredients)[0];

function generalVerdict(c: ClaimAnalysis, review: ProductReview, ingredients: string[]): ClaimsCheckItem {
  const fullList = isSourceBackedInci(review, ingredients);
  const sourceUrl = evidenceForReview(review).sourceUrl || undefined;

  if (FRAGRANCE_FREE.test(c.text)) {
    const explicit = ingredients.find((name) => /\b(?:parfum|perfume|fragrance|aroma)\b/i.test(name));
    const essentialOil = ingredients.find((name) => /\bessential\s+oil\b|\b(?:lavender|lavandula|rose|rosa|bergamot|citrus|rosemary|peppermint|eucalyptus|ylang ylang)\b.{0,35}\boil\b/i.test(name));
    const aromatic = ingredients.find((name) => /\b(?:lavender|lavandula|rose|rosa|jasmine|jasminum|geranium|pelargonium|ylang|citrus|bergamot|rosemary|rosmarinus|peppermint|mentha|eucalyptus|eugenia|clove|cinnamon|cananga)\b/i.test(name) && /\b(?:extract|water|distillate|hydrosol|oil|essence)\b/i.test(name));
    if (!fullList) return { claim: c.text, decision: "Needs proof", evidenceStatus: "Missing", note: "Fragrance status cannot be derived because a complete, source-backed ingredient list is unavailable.", sourceUrl };
    // A fragrance the source lists but we hold back as not confirmed (src/lib/list-doubts.ts) settles nothing either way.
    const heldFragrance = review.inciEvidence?.unconfirmed?.find((d) => /\b(?:parfum|perfume|fragrance|aroma)\b/i.test(d.ingredient));
    if (heldFragrance) return { claim: c.text, decision: "Needs proof", evidenceStatus: "Missing", note: heldFragrance.detail, sourceUrl };
    if (explicit || essentialOil) return { claim: c.text, decision: "Not publicly supported", evidenceStatus: "Evidence visible", note: `The complete ingredient list names ${explicit ?? essentialOil}.`, sourceUrl };
    if (aromatic) return { claim: c.text, decision: "Needs proof", evidenceStatus: "Missing", note: `Fragrance status remains unknown because the complete ingredient list includes the aromatic extract ${aromatic}.`, sourceUrl };
    return { claim: c.text, decision: "Publicly supported", evidenceStatus: "Evidence visible", note: "Derived from the complete, source-backed ingredient list; no explicit fragrance declaration or essential oil was found.", sourceUrl };
  }

  const flagged = c.riskLevel === "red-flag" || c.drugBoundaryRisk;
  if (flagged) return { claim: short(c.text), decision: "Not publicly supported", evidenceStatus: c.evidenceLevel >= 4 ? "Evidence visible" : c.evidenceLevel >= 2 ? "Mentioned only" : "Missing", note: c.evidenceNote || "" };

  // What the verified list settles by itself: a "free from X" claim, and a "formulated with X" claim that promises nothing more.
  if (fullList) {
    const concepts = resolveConcepts(c.text);
    // Only what the claim says the product is free of: "contains salicylic acid ... without drying out the skin" excludes nothing (excludedConcepts, 2026-12-09).
    const excluded = excludedConcepts(c.text);
    if (excluded.length) {
      const hits = contradictions(c.text, ingredients);
      if (hits.length) return { claim: short(c.text), decision: "Not publicly supported", evidenceStatus: "Evidence visible", note: `The complete ingredient list names ${joinAnd(hits.map((h) => h.ingredient))}.`, sourceUrl };
      // "Free from harmful chemicals and parabens": the list settles the parabens, not the "harmful chemicals", so it does not support the claim.
      if (!VAGUE_FREE_FROM.test(c.text)) return { claim: short(c.text), decision: "Publicly supported", evidenceStatus: "Evidence visible", note: `The complete, source-backed ingredient list names none of: ${joinAnd(excluded.map((k) => k.name))}.`, sourceUrl };
    }
    if (concepts.length && CONTAINS.test(c.text) && !PROMISES_RESULT.test(c.text) && !/\d\s*%/.test(c.text)) {
      const present = concepts.filter((k) => inciContainsConcept(ingredients, k));
      if (present.length === concepts.length) return { claim: short(c.text), decision: "Publicly supported", evidenceStatus: "Evidence visible", note: `The complete, source-backed ingredient list names ${joinAnd(present.map((k) => k.name))}.`, sourceUrl };
    }
  } else if (restsOnFormula(c.evidenceNote)) {
    // A claim the model backed with what the formula contains cannot be supported when we hold no verified list: La Roche-Posay's fluid had "Ultimate protection"
    // supported "by the presence of multiple UV filters" and "Invisible" by "silica and perlite" on a page that says it has no ingredient list (2026-11-25).
    return { claim: short(c.text), decision: "Needs proof", evidenceStatus: "Missing", note: "This rests on what the formula contains, and we could not verify a complete ingredient list." };
  }

  const supported = c.evidenceLevel >= LEVEL_NEEDED[c.riskLevel];
  const fromIngredients = !supported && fullList ? ingredientSupport(c, review, ingredients) : null;
  if (fromIngredients) return { claim: short(c.text), decision: "Ingredient-supported", evidenceStatus: "Ingredient-level only", note: fromIngredients, sourceUrl };
  return {
    claim: short(c.text),
    decision: supported ? "Publicly supported" : "Needs proof",
    evidenceStatus: c.evidenceLevel >= 4 ? "Evidence visible" : c.evidenceLevel >= 2 ? "Mentioned only" : "Missing",
    note: c.evidenceNote || "",
  };
}

export interface ClaimTally { total: number; supported: number; ingredient: number; needProof: number; unsupported: number;
  /** Of the supported ones, how many rest on the brand saying it was tested and still need a report. */
  flagged?: number }

/** Every claim's verdict, in the stored order. */
export function claimVerdicts(review: ProductReview): ClaimsCheckItem[] {
  const inci = reviewInciList(review);
  return dropRepeats((review.claimMap ?? []).flatMap((c) => claimItems(c, review, inci)));
}

/** The claims with the level of evidence the page can show for each, for the Test transparency row (MAX_LEVEL_STATED). */
export function claimsAtShownLevel(review: ProductReview): ClaimAnalysis[] {
  const inci = reviewInciList(review);
  return (review.claimMap ?? []).map((c) => {
    if (c.evidenceLevel <= MAX_LEVEL_STATED) return c;
    const items = claimItems(c, review, inci);
    const onlyStated = items.some((i) => i.flag) && !items.some((i) => i.settled && !i.flag && i.decision === "Publicly supported");
    return onlyStated ? { ...c, evidenceLevel: MAX_LEVEL_STATED } : c;
  });
}

export function tallyOf(items: readonly ClaimsCheckItem[]): ClaimTally {
  const supported = items.filter((i) => i.decision === "Publicly supported").length;
  const unsupported = items.filter((i) => i.decision === "Not publicly supported").length;
  const ingredient = items.filter((i) => i.decision === "Ingredient-supported").length;
  const flagged = items.filter((i) => i.flag).length;
  return { ...(flagged ? { flagged } : {}), total: items.length, supported, ingredient, needProof: items.length - supported - ingredient - unsupported, unsupported };
}

/** The Claims evidence row as a percentage of every claim: supported 1, ingredient-supported and needs proof ½, not supported 0. Null with no claims (nothing to rate). */
export function claimEvidencePct(review: ProductReview): number | null {
  const t = tallyOf(claimVerdicts(review));
  return t.total ? Math.round((100 * (t.supported + 0.5 * (t.ingredient + t.needProof))) / t.total) : null;
}
