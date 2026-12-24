/* ────────────────────────────────────────────────────────────────
   Analyser Version X1 · the v3.0 adapter (strangler)

   Turns a stored v3.0 ProductReview into facts, so the new decision can run over
   every existing analysis without calling a model. This is the shadow-mode path:
   decide on the old data, compare with the old tier, sign the preview.

   What a legacy row cannot supply is marked as such. Its claims have model-set
   evidence levels (levelOrigin "model"). Its corroboration flag is whatever the old
   engine recorded; unknown means "never checked", and a block needs it to be true.
──────────────────────────────────────────────────────────────── */

import { reviewInciList } from "@/lib/review-inci";
import { evidenceForReview } from "@/lib/review-verifier";
import type { ProductReview } from "@/lib/product-review-types";
import { FactStore } from "./factstore";
import { buildContext } from "./context";
import { claimFlags } from "./claimflags";
import { computeScreen } from "./screen";
import { buildProfile } from "./profile";
import { listLooksSane } from "./verifier";
import { computeBenchmark } from "./regulatory";
import { productScopeOf } from "@/lib/product-scope";
import { decide, type DecideOutput } from "./decision";
import { reviewSections } from "./sections";
import { claimEvidencePct, claimsAtShownLevel, unprovenPart } from "@/lib/claim-verdict";
import type { AcquisitionValue, ClaimValue, ListSource, ListValue, RuleContext, Trust } from "./types";

function sourceOf(url: string | undefined, trust: Trust, hasList: boolean, origin?: string): ListSource {
  if (!hasList) return "none";
  // A list the owner typed in from the product's own pack is named for what it is, not as "our own reading of the page" (src/data/inci/owner-supplied.ts).
  if (origin === "owner-supplied") return "pack";
  if (url && /(?:inci|inkee)decoder\.com/i.test(url)) return "incidecoder";
  if (trust >= 5) return "pack";
  if (trust === 4) return "brand_page";
  // A retailer page read by code with its quote captured is trust 3 (a Nykaa list, owner decision 2026-10-30); a retailer address alone is trust 2.
  // Both are a retailer page, not "our own reading of the page", which is the model's transcription at trust 1.
  if (trust === 2 || trust === 3) return "retailer";
  return "model";
}

const clampPts = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(15, v)) : null);

/** What a legacy row cannot know, supplied by a test or by a live run. */
export interface AdapterOverrides {
  acquisition?: Partial<AcquisitionValue>;
  rxText?: boolean;
  identityFromTextOnly?: boolean;
}

export function factsFromReview(review: ProductReview, now: string, over: AdapterOverrides = {}): FactStore {
  const store = new FactStore();
  const subject = review.productSlug ?? `${review.brand}-${review.productName}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const inci = reviewInciList(review);
  const ev = evidenceForReview(review);
  const trust: Trust = inci.length >= 1 ? (ev.captureTrust as Trust) : 0;

  const listValue: ListValue = {
    ingredients: inci,
    source: sourceOf(ev.sourceUrl || undefined, trust, inci.length > 0, review.inciEvidence?.origin),
    url: ev.sourceUrl || undefined,
    quote: ev.quote || undefined,
    capturedAt: ev.retrievedAt ?? review.reviewedAt,
    sane: listLooksSane(inci),
  };
  const listFact = inci.length
    ? store.add({ predicate: "inci.list", subject, value: listValue as unknown as Record<string, unknown>, trust, origin: trust <= 1 ? "model" : "source", spans: [], derivedFrom: [] })
    : undefined;

  const claimValues: ClaimValue[] = (review.claimMap ?? []).map((c) => ({
    text: c.text,
    platforms: [c.source],
    types: c.types ?? [c.primaryType],
    primaryType: c.primaryType,
    emotional: c.primaryType === "emotional",
    drugBoundary: c.drugBoundaryRisk === true,
    asciConcern: c.asciConcern === true,
    corroborated: c.corroborated,
    evidenceLevel: typeof c.evidenceLevel === "number" ? c.evidenceLevel : 1,
    levelOrigin: "model",
  }));
  for (const v of claimValues) {
    store.add({ predicate: "claim", subject, value: v as unknown as Record<string, unknown>, trust: 2, origin: "model", spans: [], derivedFrom: [] });
  }

  const acq: AcquisitionValue = {
    // A list our code read off a real page (brand page, INKEE, Nykaa, a database, the pack: trust 3 and up) proves a page was read, whatever the web search did.
    // Since 2026-12-02 gemini-2.5-flash mostly declines to search with our prompt, so `grounded` alone came out false and pages with a full brand list went Grey
    // as "could not read the product page". Trust 2 and below (a retailer address alone, the model's own transcription) proves nothing and stays unknown.
    pageFetched: inci.length > 0 && trust >= 3 ? true : null,
    grounded: review.researchLog ? review.researchLog.grounded : null,
    inciSource: listValue.source,
    errors: [],
    // A new analysis records how many claims the brand's own page gave (claim-source.ts). Kept none, whether or not it also dropped some: no claim was read from
    // the brand's page, so an empty claim map is "not examined", never "no claims" (owner decision 2026-11-04, after a face wash with no claims read came out Good choice).
    claimsSourceRead: review.researchLog && review.researchLog.claimsKept === 0 ? false : null,
    ...over.acquisition,
  };
  store.add({ predicate: "acquisition", subject, value: acq as unknown as Record<string, unknown>, trust: 5, origin: "derived", spans: [], derivedFrom: [] });

  const profile = buildProfile({
    name: review.productName, brand: review.brand, category: review.category ?? "", targetUser: review.targetUser ?? "",
    formulaPoints: clampPts(review.scores?.formulaLogic), overreach: review.formulaLogic?.claimOverreach === true,
    analysedAt: review.reviewedAt ?? now, identityFromTextOnly: over.identityFromTextOnly === true,
  });
  store.add({ predicate: "profile", subject, value: profile as unknown as Record<string, unknown>, trust: 5, origin: "derived", spans: [], derivedFrom: [] });

  if (over.rxText) store.add({ predicate: "page.signal", subject, value: { rxText: true }, trust: 4, origin: "source", spans: [], derivedFrom: [] });

  if (inci.length) {
    const screen = computeScreen(review, inci, claimFlags(claimValues, inci));
    store.add({ predicate: "screen", subject, value: screen as unknown as Record<string, unknown>, trust: 5, origin: "derived", spans: [], derivedFrom: listFact ? [listFact.id] : [] });
    store.add({ predicate: "benchmark", subject, value: computeBenchmark(inci, review.productName, undefined, screen.prohibited, productScopeOf(review.productName, review.category ?? "")) as unknown as Record<string, unknown>, trust: 5, origin: "derived", spans: [], derivedFrom: listFact ? [listFact.id] : [] });
  }
  return store;
}

export type ReviewDecision = DecideOutput & { ctx: RuleContext };

/** Decide on a stored v3.0 analysis. No network, no model. */
export function decideReview(review: ProductReview, now: string = new Date().toISOString(), over: AdapterOverrides = {}): ReviewDecision {
  // The page's own section colours go in with the facts: the decision reads the same four the page draws (see sections.ts).
  const ctx: RuleContext = { ...buildContext(factsFromReview(review, now, over), now), sections: reviewSections({ ...review, claimMap: claimsAtShownLevel(review) }, claimEvidencePct(review)) };
  const out = decide(ctx);
  // The sentence names only the half of a claim that lacks proof: it said a whole "UVA, UVB & blue light" claim had no test above a list that ticks its UVA and UVB half.
  const reasons = out.decision.reasons.map((r) => {
    const claim = r.ruleId === "caution.claim_gap" ? (r.evidence as { claim?: string } | undefined)?.claim : undefined;
    const part = claim ? unprovenPart(claim, review) : null;
    return part ? { ...r, text: r.text.replace("“", `${part} of “`) } : r;
  });
  return { ...out, decision: { ...out.decision, reasons }, ctx };
}
