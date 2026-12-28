/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Product Review engine ("v3.0")
   Runs the original PRODUCT_REVIEW_SYSTEM_PROMPT (grounded web search),
   pulls a product image, and DERIVES an approved / not-approved verdict
   in code from the review's own signals (drug-boundary / red-flag claims,
   claim evidence, formula overreach). The LLM researches; code decides.
──────────────────────────────────────────────────────────────── */

import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { PRODUCT_REVIEWS_TAG, CATALOGUE_TTL_S, bustCatalogueCache, sharedRead } from "@/lib/data-cache";
import { stripCiteTags } from "@/lib/strip-cite-tags";
import { reconcileMissingIngredients } from "@/lib/review-ingredient-state";
import { withPlainLine } from "@/lib/plain-line";
import { unwrapAdRedirect } from "@/lib/retailer-pages";
import { citesAcceptedSource, withBrandWebsiteClaimsOnly } from "@/lib/claim-source";
import { brandSaysFree, entriesDisagree, freeFromSubjects, isThirdPartyOrigin, mergeDoubts, withoutDoubted, type ListDoubt } from "@/lib/list-doubts";
import { evaluateEvidence, validateProposal, type Capture } from "@/lib/neurosymbolic/harness";
import { PRODUCT_REVIEW_SYSTEM_PROMPT } from "@/lib/product-review-context";
import { askShort, generateResilientWithMeta, researchLogFrom, type GroundingRecord } from "@/lib/gemini";
import { findOutsideTests, mergeGrounding, researchBlock, researchProduct } from "@/lib/review-research";
import { findProductReviewImage, isLiveImage } from "@/lib/product-image";
import { resolveINCI, inciGroundTruthBlock } from "@/lib/inci-fetch";
import type { INCIResult } from "@/lib/inci-fetch";
import { fetchProductPage } from "@/lib/product-page";
import { retailerProductSlug } from "@/lib/retailer-pages";
import { fetchPageMarkdown, titleFromMarkdown, productBodyExcerpt, evidenceLinksFromMarkdown } from "@/lib/scrape";
import { imageEvidenceBlock } from "@/lib/evidence-images";
import { brandsOwnName, defaultBrandInciDeps, findBrandInci, recordCandidates, withKnownCandidates } from "@/lib/brand-inci";
import { joinReads, joinSplitNames, type JoinedName } from "@/lib/inci-split-names";
import { splitNameProof } from "@/lib/split-name-proof";
import { findOwnerSupplied } from "@/lib/owner-supplied-inci";
import type { InciAlternative } from "@/lib/inci-from-page";
import { reviewInciList } from "@/lib/review-inci";
import { upsertVerifiedProduct, slugify, canonicalizeBrand, brandNameVariants } from "@/lib/verified-store";
import { isSameProduct, titleIdentifiesProduct, IDENTITY_PLACEHOLDER } from "@/lib/product-identity";
import { looksLikeInciList } from "@/lib/inci-paste";
import { savedMatch } from "@/lib/review-lookup";
import { MAX_TYPEAHEAD, typeaheadMatches } from "@/lib/product-suggest";
import { getBrandCatalogue, invalidateBrandCatalogue, knownBrandNames, suggestionsFor, type BrandCatalogue } from "@/lib/analysed-catalogue";
import { brandTyped, namesStoredProduct, queryNamesNoProduct, resultNamesNoProduct, type NeedsProductResult, type NoSpecificProduct, type ProductSuggestion } from "@/lib/specific-product";
import { evidenceForReview, isAnchored, makeInciEvidence } from "@/lib/review-verifier";
import { buildProductPageChecks } from "@/lib/web-shopper-checks";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveConcepts, inciContainsConcept } from "@/lib/ingredient-intel";
import { bannedIngredientsInInci, endocrineFlaggedInInci } from "@/lib/ingredient-db";
import { productScopeOf } from "@/lib/product-scope";
import { unratedInputOf, unratedKindOf, type UnratedKind } from "@/lib/unrated-kind";
import { ANALYSER_FLAGS, isFlagOn } from "@/lib/analyser-flags";
import { pillarStanding } from "@/lib/pillar-standing";
import { addDiscoveredNames } from "@/lib/ingredient-directory";
import { findTaxonomyMatch, getTaxonomyItem, PRODUCT_TYPES, CONCERNS } from "@/data/taxonomy";
import { refreshAfterNewAnalysis } from "@/lib/site-refresh";
import type { ProductReview, DerivedVerdict, ReviewGate, ProductReviewScores, ClaimAnalysis, ProductImageSource, PillarOutcome } from "@/lib/product-review-types";

export const REVIEW_METHODOLOGY_VERSION = "TCS v3.0";

const isURL = (t: string) => /^https?:\/\//i.test(t.trim());

const SKIP_URL_SEGMENTS = new Set([
  "collections", "products", "pages", "categories", "category",
  "all", "shop", "store", "product", "items", "listing", "p", "dp",
]);

function identityPlaceholder(value: string | null | undefined): boolean {
  if (!value?.trim()) return true;
  const normalized = value.trim().replace(/[.!?]+$/, "");
  return /^(?:unknown(?:\s+brand|\s+product)?|n\s*\/\s*a|not available|amazon(?:\.(?:in|com))?)$/i.test(normalized) || IDENTITY_PLACEHOLDER.test(value);
}

function productNameHintFromURL(url: string): string {
  // A retailer's product page spells the name in a place of its own (Myntra's first long segment is the category).
  const fromRetailer = retailerProductSlug(url);
  if (fromRetailer) return fromRetailer;
  try {
    const segments = new URL(url).pathname.split("/").filter(Boolean);
    const candidates = segments
      .filter((segment) => segment.length > 3 && !/^\d+$/.test(segment) && !SKIP_URL_SEGMENTS.has(segment.toLowerCase()))
      .map((segment) => segment.replace(/\.(?:html?|php)$/i, "").replace(/[-_]+/g, " ").trim());
    return candidates.find((candidate) => (candidate.toLowerCase().match(/[a-z]{2,}/g) ?? []).length >= 2)
      ?? candidates.at(-1) ?? "";
  } catch {
    return "";
  }
}

function hasDescriptiveProductPath(url: string): boolean {
  const hint = productNameHintFromURL(url);
  if (identityPlaceholder(hint)) return false;
  return (hint.toLowerCase().match(/[a-z]{2,}/g) ?? []).length >= 2;
}

/** Tolerant JSON extraction · handles a stray prose preamble or code fence. */
function parseJSON(text: string): Record<string, unknown> | null {
  if (!text) return null;
  let s = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  s = s.slice(start, end + 1).replace(/,(\s*[}\]])/g, "$1"); // tolerate trailing commas (common LLM slip)
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function isValidProductReview(p: unknown): p is ProductReview {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  if (o.type !== "product-review") return false;
  if (typeof o.productName !== "string" || !o.productName) return false;
  if (!Array.isArray(o.claimMap)) return false;
  const scores = o.scores as Record<string, unknown> | undefined;
  if (!scores || typeof scores.total !== "number") return false;
  return true;
}

/* ═══════════════ Code-verified hard flags (the guardrails) ═══════════════
   A product can only drop to "Not Recommended" on a HARD flag, and a hard flag
   must survive two code checks, so the model can never send an honest product
   down a tier by fabricating a claim or mis-reading the INCI:

     Guardrail 1 - INCI truth: a "contains X" claim is never a contradiction
       (an absent active is UNVERIFIED, not a lie). A "free-from X" claim only
       counts against the brand when X is CONFIRMABLY present in the retrieved
       INCI. If we cannot confirm the contradiction in code, we void the flag.
     Guardrail 2 - corroboration: a claim the engine could not find in any
       source it actually scraped (corroborated === false) is never hard-flagged
       - it may be a model hallucination (e.g. an invented "silicone-free"). */

const isFreeFromClaim = (t: string) => /\bfree\b|[- ]free\b|\bwithout\b|\bno\b\s|\bzero\b/i.test(t);
const isContainsClaim = (t: string) => /\bwith\b|\bcontains?\b|\benriched\b|\bboosted\b|\binfused\b|\bpowered by\b|\d+\s*%/i.test(t);

/** Guardrail 1. Returns true when a contradiction/red-flag on an ingredient
    claim is CODE-CONFIRMED against the retrieved INCI, false when it should be
    voided. It defers all ingredient-identity questions to the ingredient
    intelligence layer, so "Hyaluronic Acid" ↔ "Sodium Hyaluronate", "sulphate"
    ↔ SLS/SLES (but not Magnesium Sulphate), etc. are understood in one place.
    Non-ingredient hard flags (drug-boundary treatment language) are judged
    separately in deriveVerdict. */
function inciConfirmsContradiction(claimText: string, inci: string[]): boolean {
  if (!inci.length) return false; // no INCI retrieved → cannot confirm → void

  // "contains X" is never a contradiction: a present active supports the claim,
  // an absent one is merely unverified. Either way, not a hard flag.
  if (isContainsClaim(claimText) && !isFreeFromClaim(claimText)) return false;

  // "free-from X": a genuine contradiction only when the ingredient intelligence
  // layer confirms one of the named things (across all its INCI forms) is present.
  // resolveConcepts (plural) handles multi-target claims like "silicone & paraben free".
  if (isFreeFromClaim(claimText)) {
    return resolveConcepts(claimText).some((concept) => inciContainsConcept(inci, concept));
  }
  return false;
}

/** Is this claim an INCI-based flag (free-from / contains / percentage active)
    rather than a drug-boundary treatment claim? Those go through guardrail 1. */
function isIngredientClaim(t: string): boolean {
  return isFreeFromClaim(t) || isContainsClaim(t);
}

/* Actives that make a product a LICENSED DRUG in India (Drugs & Cosmetics Act),
   not a cosmetic. A product built on any of these is regulated as a medicine and
   is entitled to make treatment claims a cosmetic could not - so it must not be
   scored against the Clean Sheet COSMETIC standard at all. We detect it and mark
   the review "not assessed as a cosmetic" rather than condemning it for claims it
   is actually licensed to make. Salicylic acid, niacinamide, zinc pyrithione,
   piroctone olamine, climbazole and the like are cosmetic actives and are NOT on
   this list. No entry is concentration-gated today; `minConcentration` is kept for the day one is. */
const LICENSED_DRUG_ACTIVES: { re: RegExp; name: string; minConcentration?: number }[] = [
  { re: /ketoconazole/i, name: "Ketoconazole" },
  { re: /\bminoxidil\b/i, name: "Minoxidil" },
  { re: /selenium\s+sul(f|ph)ide/i, name: "Selenium sulfide" },
  { re: /coal\s+tar/i, name: "Coal tar" },
  { re: /\bclindamycin\b/i, name: "Clindamycin" },
  { re: /\berythromycin\b/i, name: "Erythromycin" },
  { re: /benzoyl\s+peroxide/i, name: "Benzoyl peroxide" },
  { re: /\btretinoin\b|retinoic\s+acid/i, name: "Tretinoin" },
  { re: /\badapalene\b/i, name: "Adapalene" },
  { re: /\bciclopirox\b/i, name: "Ciclopirox" },
  { re: /\bmupirocin\b/i, name: "Mupirocin" },
  { re: /\bterbinafine\b/i, name: "Terbinafine" },
  { re: /\bfluconazole\b/i, name: "Fluconazole" },
  { re: /\bpermethrin\b/i, name: "Permethrin" },
  // Azelaic acid is not here, at any strength: it is dual-use, and a product is a prescription
  // drug only when it says so itself (a prescription notice, src/lib/drug-signals.ts), never
  // because of an ingredient and a percentage.
];

/** Best-effort concentration (%) for a given active, read from the product
    name (e.g. "Aziderm cream 20%", "Finacea 15% Gel"). Prefers a % found
    right next to the active's own name over a bare % elsewhere in the title,
    so a multi-active name doesn't misattribute another ingredient's dose.
    Returns null when no percentage can be found - callers must treat that as
    "unknown", never as "high enough to gate on". */
function activeConcentrationFromName(productName: string, activeRe: RegExp): number | null {
  const near = new RegExp(`${activeRe.source}[^%\\d]{0,25}(\\d{1,2}(?:\\.\\d+)?)\\s*%`, "i");
  const before = new RegExp(`(\\d{1,2}(?:\\.\\d+)?)\\s*%[^%]{0,25}${activeRe.source}`, "i");
  const bare = /(\d{1,2}(?:\.\d+)?)\s*%/;
  const m = productName.match(near) ?? productName.match(before) ?? productName.match(bare);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : null;
}

/** Drug actives found in the retrieved INCI. Empty when none (or no INCI).
    Concentration-gated actives (see minConcentration above) also need the
    product name to confirm they're dosed at prescription strength - an
    undisclosed or sub-threshold concentration stays cosmetic. */
function licensedDrugActivesInInci(inci: string[], productName: string): string[] {
  if (!inci.length) return [];
  const joined = inci.join(" · ");
  return LICENSED_DRUG_ACTIVES.filter((d) => {
    if (!d.re.test(joined)) return false;
    if (d.minConcentration == null) return true;
    const pct = activeConcentrationFromName(productName, d.re);
    return pct != null && pct >= d.minConcentration;
  }).map((d) => d.name);
}

/* Common words that don't identify what a claim is ABOUT - ignored when we test
   whether a claim's subject actually appears in the scraped page. */
const CLAIM_STOP = new Set([
  "with", "without", "free", "from", "this", "that", "your", "skin", "hair",
  "product", "formula", "helps", "help", "provides", "clinically", "tested",
  "proven", "results", "visible", "reduces", "improves",
]);

/** Does `text` (lower-cased) actually ASSERT "free from <subject>"? A bare mention of
    the word is not an assertion: the product's own ingredient list names the very
    thing a free-from claim denies ("…Panthenol, Fragrance, Sodium Benzoate…"), so a
    word match would let the contradiction vouch for the claim it contradicts.
    Accepts "fragrance-free", "free from/of … fragrance", "without/no/zero … fragrance",
    with the second form kept inside one sentence. */
function corpusAssertsFreeFrom(text: string, subject: string): boolean {
  const stem = subject.replace(/s$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/^sul(?:ph|f)/, "sul(?:ph|f)");
  return new RegExp(`${stem}\\w*[\\s-]*(?:free|less)\\b|\\b(?:free\\s+(?:from|of)|without|zero|devoid\\s+of|no)\\b[^.;\\n]{0,80}?${stem}`).test(text);
}

/** Guardrail 2. When a real text corpus was scraped, mark each hard-flag
    candidate claim as corroborated only if its distinctive subject word(s)
    actually appear in that text. A substantial corpus that never mentions the
    claim's subject ⇒ corroborated=false (likely fabricated). A free-from claim
    needs the text to assert it (see corpusAssertsFreeFrom), not merely name the
    subject. No/short corpus (e.g. a name-only query) ⇒ left undefined (assumed
    made). Mutates in place. */
export function markClaimCorroboration(review: ProductReview, corpus: string): void {
  const text = corpus.toLowerCase();
  if (text.replace(/\s+/g, " ").trim().length < 400) return; // too little to judge

  for (const c of review.claimMap ?? []) {
    if (!(c.drugBoundaryRisk || c.riskLevel === "red-flag")) continue; // only hard candidates
    const distinctive = (c.text.toLowerCase().match(/[a-z]+/g) || [])
      .filter((t) => t.length >= 5 && !CLAIM_STOP.has(t))
      .sort((a, b) => b.length - a.length)
      .slice(0, 2);
    if (!distinctive.length) continue; // nothing distinctive to test - leave as made
    c.corroborated = isFreeFromClaim(c.text)
      ? distinctive.some((t) => corpusAssertsFreeFrom(text, t))
      : distinctive.some((t) => text.includes(t));
  }
}

/* Corroboration corpus for a NAME query (guardrail 2, path-parity fix).
   A URL paste gives markClaimCorroboration a real page to check hard-flag claims
   against; a name query historically gave it nothing, so the SAME product could
   be condemned on the model's word when searched by name yet cleared when pasted
   as a link. This resolves the product's marketplace listing (Amazon.in, Nykaa)
   the same way a shopper would and scrapes it, so a name query corroborates hard
   flags against a source we actually read - just like the URL path. Best-effort
   and keyless: on a miss it returns "", and the caller falls back to the prior
   name-query behaviour. Amazon + Nykaa run in parallel to bound latency.

   Only a product page whose title names THIS product counts. A search-results page
   is never used: it carries blurbs for sibling products and the storefront's own
   navigation, so "Fragrance-free" was once "corroborated" for a Cetaphil cleanser
   by another Cetaphil product's listing plus Nykaa's "Fragrance" menu. A miss is
   safe: a free-from contradiction needs corroborated === true (see deriveVerdict),
   so with no page about this product it cannot force "Not Recommended". */
async function marketplaceListingCorpus(brand: string, productName: string): Promise<string> {
  // The product name usually repeats the brand already ("Cetaphil Gentle Skin Cleanser").
  const query = (productName.toLowerCase().includes(brand.toLowerCase()) ? productName : `${brand} ${productName}`).trim();
  if (!query) return "";
  const enc = encodeURIComponent(query);
  const sources: { search: string; pdp: RegExp }[] = [
    { search: `https://www.amazon.in/s?k=${enc}`, pdp: /https?:\/\/www\.amazon\.in\/[^)\s]*dp\/[A-Z0-9]{10}/i },
    { search: `https://www.nykaa.com/search/result/?q=${enc}`, pdp: /https?:\/\/www\.nykaa\.com\/[^)\s]+\/p\/\d+/i },
  ];
  const parts = await Promise.all(
    sources.map(async ({ search, pdp }) => {
      const searchMd = await fetchPageMarkdown(search, 30000);
      const url = searchMd?.match(pdp)?.[0];
      if (!url) return "";
      const pdpMd = await fetchPageMarkdown(url, 40000);
      // The top hit for a "[brand] [product]" search is often a sibling product
      // (no listing for this one, or a different pack): read it only if its title
      // names this product.
      if (!pdpMd || !titleIdentifiesProduct(titleFromMarkdown(pdpMd), brand, productName)) return "";
      return productBodyExcerpt(pdpMd, 4000);
    }),
  );
  return parts.filter(Boolean).join("\n---\n");
}

/* ═══════════════ Derived standing (computed in code) ═══════════════
   Four displayed standings, best → worst: Good Standing, Room to Improve, Not
   Recommended, Licensed Drug. Internally the strict "approved" bar still exists
   and gates on the claim-evidence dimension - the CLAIMS themselves must hold
   up, not just a good blended score - but it no longer carries its own badge:
   "approved" and "mostly-clean" both display as "Good Standing", the highest
   standing a product visibly carries. "Not Recommended" is the ONLY
   negative-naming tier and requires a code-verified problem. Missing proof is
   "Room to Improve", never "Not Recommended". Full definitions in STAMPS.md. */
export const APPROVAL_BAR = 85;
const CLAIM_EVIDENCE_BAR = 15; // out of 20 - headline claims carry finished-product / clinical proof

/* ═══════════════ Code-authoritative scoring (the maths) ═══════════════
   The model returns a score for each of the seven sections AND a `total`, but
   the total is the number the verdict tier is gated on, so it must be OUR sum,
   not the model's. The model can (and does) return a `total` that doesn't equal
   the sum of its own sections, or a section above its cap - both would let an
   inflated `total` reach the approval bar. reconcileScores is the one place the
   arithmetic is enforced: every section is clamped to its published maximum, the
   total is recomputed as the code sum, and the band label is derived from that
   sum. The model researches the parts; the code adds them up. */
const SECTION_MAX: Record<keyof Omit<ProductReviewScores, "total" | "label">, number> = {
  priceFairness: 10,
  claimClarity: 15,
  claimEvidence: 20,
  ingredientTransparency: 20,
  formulaLogic: 15,
  consumerSuitability: 10,
  platformConsistency: 10,
};
// The /100 scale is the sum of the section caps. Assert it at module load so a
// future section-cap edit that breaks the scale fails loudly instead of silently
// shifting every score and tier.
const TOTAL_MAX = 100;
{
  const capSum = Object.values(SECTION_MAX).reduce((a, b) => a + b, 0);
  if (capSum !== TOTAL_MAX) {
    throw new Error(`Clean Sheet section caps sum to ${capSum}, expected ${TOTAL_MAX}`);
  }
}

/** Band label for a /100 total, matching the SCORING SYSTEM bands in the prompt.
    Derived from the code total so the label can never contradict the sum. */
function totalLabel(total: number): ProductReviewScores["label"] {
  if (total >= 85) return "Clean Sheet Strong";
  if (total >= 75) return "Mostly Transparent";
  if (total >= 55) return "Needs More Clarity";
  if (total >= 40) return "High Claim Risk";
  return "Consumer Confusion Risk";
}

const clampSection = (v: unknown, max: number): number => {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 0;
  return Math.max(0, Math.min(max, Math.round(n)));
};

/* The Claim Evidence section (20 pts) is the single biggest reward and one of
   the two gates on approval, yet the model both grades it AND assigns each
   claim's evidenceLevel - so it can hand out 18/20 while its own claimMap shows
   nothing better than borrowed ingredient research. This turns the prompt's own
   Section-3 banding into a code CEILING: claimEvidence can be no higher than the
   best finished-product evidence actually present in the claimMap supports.
     max evidenceLevel 6-7 (clinical / published) → up to 20
     max evidenceLevel 4-5 (finished-product / third-party) → up to 17
     max evidenceLevel 3   (active % disclosed only)        → up to 13
     max evidenceLevel 2   (ingredient research only)       → up to 7
     max evidenceLevel ≤1 / no claims                       → up to 2
   Because the approval bar is claimEvidence ≥ 15, approval now REQUIRES at least
   one substantive claim at Level 4+ (a real finished-product test), matching the
   prompt's "an ingredient study is Level 2 for a finished-product claim" rule.
   Only downward: it never raises the model's own number. Emotional puffery and
   claims the corroboration guardrail rejected (corroborated===false) cannot
   supply the evidence, so feel-good or fabricated claims can't lift the ceiling. */
export function evidenceCeiling(claimMap: ClaimAnalysis[] | undefined): number {
  const levels = (claimMap ?? [])
    .filter((c) => c.corroborated !== false && c.primaryType !== "emotional")
    .map((c) => (typeof c.evidenceLevel === "number" ? c.evidenceLevel : 0));
  const max = levels.length ? Math.max(...levels) : 0;
  if (max >= 6) return 20;
  if (max >= 4) return 17;
  if (max >= 3) return 13;
  if (max >= 2) return 7;
  return 2;
}

export interface ReconciledScores {
  /** Section scores clamped to their caps, total recomputed as the code sum,
      label derived from that total. */
  scores: ProductReviewScores;
  /** The total the model claimed (0 if it returned none), for audit / logging. */
  modelTotal: number;
  /** code total − model total. Non-zero means the model's arithmetic was off. */
  delta: number;
}

/** Recompute a review's `total` and `label` from its section scores in code.
    Sections are clamped to their caps first, so neither an out-of-range section
    nor a mismatched model `total` can inflate a product toward the approval bar.
    When `opts.evidenceCeiling` is given (from evidenceCeiling(claimMap)),
    claimEvidence is additionally capped to what the structured evidence supports
    before the total is summed - so the reward and the total both reflect the real
    evidence, not the model's asserted number. */
export function reconcileScores(
  raw: Partial<ProductReviewScores> | undefined,
  opts?: { evidenceCeiling?: number },
): ReconciledScores {
  const priceFairness = clampSection(raw?.priceFairness, SECTION_MAX.priceFairness);
  const claimClarity = clampSection(raw?.claimClarity, SECTION_MAX.claimClarity);
  let claimEvidence = clampSection(raw?.claimEvidence, SECTION_MAX.claimEvidence);
  if (typeof opts?.evidenceCeiling === "number") claimEvidence = Math.min(claimEvidence, opts.evidenceCeiling);
  const ingredientTransparency = clampSection(raw?.ingredientTransparency, SECTION_MAX.ingredientTransparency);
  const formulaLogic = clampSection(raw?.formulaLogic, SECTION_MAX.formulaLogic);
  const consumerSuitability = clampSection(raw?.consumerSuitability, SECTION_MAX.consumerSuitability);
  const platformConsistency = clampSection(raw?.platformConsistency, SECTION_MAX.platformConsistency);

  const total = Math.min(
    TOTAL_MAX,
    priceFairness + claimClarity + claimEvidence + ingredientTransparency +
      formulaLogic + consumerSuitability + platformConsistency,
  );
  const modelTotal = typeof raw?.total === "number" && Number.isFinite(raw.total) ? Math.round(raw.total) : 0;

  return {
    scores: {
      priceFairness, claimClarity, claimEvidence, ingredientTransparency,
      formulaLogic, consumerSuitability, platformConsistency,
      total,
      label: totalLabel(total),
    },
    modelTotal,
    delta: total - modelTotal,
  };
}

/** reconcileScores for a whole review: applies the code arithmetic AND the
    evidence ceiling derived from the review's own claimMap. This is the form the
    engine uses everywhere a full review is in hand; call reconcileScores directly
    only when the claimMap is genuinely unavailable. */
export function reconcileReviewScores(review: Pick<ProductReview, "scores" | "claimMap">): ReconciledScores {
  return reconcileScores(review.scores, { evidenceCeiling: evidenceCeiling(review.claimMap) });
}

export function deriveVerdict(r: ProductReview): DerivedVerdict {
  // Grade against the CODE total (with the evidence ceiling applied), never the
  // model's own `total` or its unverified claimEvidence number.
  const norm = reconcileReviewScores(r).scores;
  const evidencePts = norm.claimEvidence;                // out of 20
  const formulaPts = norm.formulaLogic;                  // out of 15
  const total = norm.total;                              // out of 100
  const overreach = r.formulaLogic?.claimOverreach === true;
  const inci = reviewInciList(r);

  /* HARD flags, judged claim by claim. The model historically over-flags two
     harmless patterns - standard SPF/PA labelling (sunscreens are licensed
     cosmetics in India) and aspirational puffery - and, as seen in the wild,
     sometimes fabricates a "free-from" claim or ignores a present active. The
     two guardrails below turn its assertion into a code-verified fact before it
     can count. A hard flag is only:
       - a drug-boundary claim that is NOT plain SPF/UV labelling, OR
       - a red-flag whose context is a treatment promise / unlawful language,
         OR an INCI contradiction that guardrail 1 actually confirms -
     and in every case the claim must be corroborated (guardrail 2). */
  const SPF_LABEL_RE = /spf|pa\+|uva|uvb|broad.?spectrum|sun.?protection|blue light/i;
  const HARD_RED_RE = /\b(cures?|treats?|heals?|whitens?|whitening|fairness|lightens?\s+skin|permanent(?:ly)?|guaranteed?)\b|contradict|not listed in|inci lists|own ingredient/i;

  // Hard flags come in three kinds, and they no longer carry the same weight:
  //   - "contradiction": the claim is factually false about THIS product - an
  //     ingredient claim the retrieved INCI contradicts (e.g. "with Ketoconazole"
  //     on an INCI that has none, or a "free-from" that the INCI disproves). A
  //     product that lies about its own contents is Not Recommended.
  //   - "fairness": a skin-whitening / fairness / skin-lightening claim. India
  //     (ASCI) treats these as a public-harm category, so The Clean Sheet does
  //     NOT soften them - they stay Not Recommended even when the product is
  //     otherwise safe. (Cosmetic "brightening" / "dark-spot" claims are not
  //     fairness claims and are not caught here.)
  //   - "boundary": other drug-territory treatment LANGUAGE ("eliminates
  //     dandruff", "cures acne") on a product that is otherwise safe and honestly
  //     labelled. A claims/ASCI overreach, not a safety or honesty failure, so it
  //     caps the standing at "Room to Improve" rather than the worst tier.
  const CONTRADICTION_CTX_RE = /contradict|not listed in|inci lists|own ingredient|absent from|no .*in the (inci|ingredient)/i;
  // Matches skin-whitening / fairness / skin-lightening claims, but NOT negated
  // forms ("non-whitening", "no whitening" - a sunscreen boasting no white cast),
  // and NOT bare "white" (white cast, white tea). "whiter/whitest" do count.
  const FAIRNESS_RE = /(?<!\b(?:non|no|not|without|anti)[\s-])\b(whit(?:en(?:s|ed|ing)?|er|est)|fairness|skin[\s-]+lighten(?:s|ed|ing)?|permanent(?:ly)?[\s-]+(?:whiten|lighten|fair))/i;
  type HardKind = "contradiction" | "fairness" | "boundary";
  const hardClassified: { c: ClaimAnalysis; kind: HardKind }[] = [];

  for (const c of r.claimMap ?? []) {
    // Guardrail 2: a claim the engine could not corroborate in any scraped
    // source is never counted - it may be a hallucination.
    if (c.corroborated === false) continue;

    const ctx = `${c.text} ${c.evidenceNote ?? ""} ${c.asciNote ?? ""} ${c.drugBoundaryNote ?? ""}`;
    const isDrugBoundary = c.drugBoundaryRisk && !SPF_LABEL_RE.test(c.text);
    const isRedFlag = c.riskLevel === "red-flag" && HARD_RED_RE.test(ctx);
    if (!isDrugBoundary && !isRedFlag) continue;

    // Guardrail 1: if this is an ingredient (free-from / contains) claim, the
    // contradiction must be code-confirmed against the retrieved INCI. Absent
    // confirmation, void it. Drug-boundary treatment claims are not INCI claims
    // and pass through (still subject to guardrail 2 above).
    if (isIngredientClaim(c.text) && !isDrugBoundary) {
      // A free-from contradiction may only stand when it was corroborated in a
      // scraped source. On a name-only query, where no page was read, we cannot
      // confirm the brand ever made the claim, so we do NOT let it force "Not
      // Recommended" (the conservative, defensible direction).
      if (c.corroborated !== true) continue;
      if (!inciConfirmsContradiction(c.text, inci)) continue;
      hardClassified.push({ c, kind: "contradiction" });
      continue;
    }

    // Fairness/whitening stays severe; a red-flag whose context names an INCI
    // contradiction is a contradiction; everything else is a boundary overreach.
    const kind: HardKind =
      FAIRNESS_RE.test(ctx) ? "fairness"
      : !isDrugBoundary && CONTRADICTION_CTX_RE.test(ctx) ? "contradiction"
      : "boundary";
    hardClassified.push({ c, kind });
  }

  const hardClaims = hardClassified.map((x) => x.c);
  const contradictionFlags = hardClassified.filter((x) => x.kind === "contradiction").length;
  const fairnessFlags = hardClassified.filter((x) => x.kind === "fairness").length;
  const boundaryFlags = hardClassified.filter((x) => x.kind === "boundary").length;

  // Mark voided claims so the UI / audit trail can show WHY a model flag was
  // dropped (mutation is safe - deriveVerdict owns the derived view).
  for (const c of r.claimMap ?? []) {
    const ctx = `${c.text} ${c.evidenceNote ?? ""} ${c.asciNote ?? ""} ${c.drugBoundaryNote ?? ""}`;
    const wasCandidate =
      (c.drugBoundaryRisk && !SPF_LABEL_RE.test(c.text)) ||
      (c.riskLevel === "red-flag" && HARD_RED_RE.test(ctx));
    c.inciFlagVoided = wasCandidate && !hardClaims.includes(c);
  }

  const hardFlags = hardClaims.length;

  // Hard SAFETY gate: an ingredient PROHIBITED in cosmetics (not merely
  // concentration-restricted) can never carry a Clean Sheet approval. This is
  // the one place ingredient safety reaches the stamp, so the badge and the
  // safety screen can no longer contradict each other.
  // A ban that names a kind of product (Polyethylene: "banned in rinse-off products") counts only for that kind (src/lib/product-scope.ts).
  const banned = bannedIngredientsInInci(inci, productScopeOf(r.productName, r.category ?? ""));
  const hasBannedIngredient = banned.length > 0;

  // Endocrine-activity flag: legal-but-flagged (e.g. certain chemical UV
  // filters, longer-chain parabens), not a prohibition. It must not silently
  // disappear the way it previously did - so it cannot reach the internal
  // strict "approved" bar (below; not that it would show a different badge
  // now - both "approved" and "mostly-clean" display as "Good Standing" - but
  // the distinction still matters for the headline note), and it also does not
  // hard-fail the safety gate or drag a product down to "Not Recommended",
  // consistent with how the rest of the site treats a legal-but-flagged
  // concern as context rather than a condemnation.
  const endocrineFlagged = endocrineFlaggedInInci(inci);
  const hasEndocrineFlag = endocrineFlagged.length > 0;

  // The banned-ingredient screen can only clear a product it can actually read.
  // With NO retrieved INCI (common for Indian / newly-launched brands not on
  // INCIDecoder and without a scrapable PDP list), bannedIngredientsInInci([])
  // trivially returns nothing - "no banned ingredient FOUND" is not "safe",
  // it is "not checked". Unverified safety must not earn the top stamp (a
  // prohibited fairness active like hydroquinone would slip straight through),
  // so a retrieved INCI is required for approval. It is NOT grounds to condemn:
  // missing data is never "Not Recommended".
  const safetyVerifiable = inci.length > 0;

  // Gates are informational; `lawful` or the safety gate can block on their own.
  const lawful = hardFlags === 0;
  const honest = evidencePts >= 10;                      // ≥ half the evidence points
  // Material overreach = flagged AND the formula score itself is mediocre.
  // A strong formula (11+/15) with one ambitious claim noted passes with a caveat.
  const materialOverreach = overreach && formulaPts < 11;
  const soundFormula = formulaPts >= 8 && !materialOverreach;

  const gates: ReviewGate[] = [
    {
      id: "safety",
      label: "Ingredient safety",
      passed: safetyVerifiable && !hasBannedIngredient,
      detail: hasBannedIngredient
        ? `Contains an ingredient prohibited in cosmetics: ${banned.map((b) => b.name).join(", ")}`
        : !safetyVerifiable
          ? "No ingredient list could be retrieved, so the safety screen could not run - approval is withheld until an INCI is available"
          : hasEndocrineFlag
            ? `No ingredient prohibited in cosmetics found, but contains an ingredient flagged for endocrine activity (legal at its permitted concentration): ${endocrineFlagged.map((e) => e.name).join(", ")}`
            : "No ingredient prohibited in cosmetics found in the retrieved list",
    },
    {
      id: "claims",
      label: "Lawful claims",
      passed: lawful,
      detail: lawful
        ? "No drug-boundary or INCI-contradicted claims confirmed"
        : `${hardFlags} claim(s) cross the India drug-cosmetic boundary or are contradicted by the product's own INCI`,
    },
    {
      id: "evidence",
      label: "Honest evidence",
      passed: honest,
      detail: honest
        ? "Claims are substantially backed by visible evidence"
        : "Most claims rely on borrowed ingredient-level evidence, not finished-product proof",
    },
    {
      id: "formula",
      label: "Formula supports claims",
      passed: soundFormula,
      detail: soundFormula
        ? overreach
          ? "The formula delivers the core claims; one claim is noted as ambitious"
          : "The formula and format plausibly deliver the claims"
        : materialOverreach
          ? "Claims go beyond what this formula/format can plausibly deliver"
          : "Formula logic is weak relative to the claims made",
    },
  ];

  // A licensed drug is regulated as a medicine, not a cosmetic. It is entitled to
  // make treatment claims a cosmetic could not, so scoring it on the Clean Sheet
  // cosmetic standard would be a category error. Detect it and exclude it with a
  // note rather than condemning it. This gate wins over every cosmetic tier below.
  const drugActives = licensedDrugActivesInInci(inci, r.productName ?? "");
  const isDrug = drugActives.length > 0;

  /* Cosmetic standing ladder (best → worst). Two changes from the old rule:
     - not-recommended is now reserved for a product that is UNSAFE or DISHONEST
       about itself - a banned ingredient, or a claim its own INCI contradicts.
       A safe, honestly-labelled product does not land here just for aggressive
       ad copy.
     - a drug-boundary treatment CLAIM ("eliminates dandruff", "cures acne") on
       an otherwise safe product caps the standing at "Room to Improve" - a
       claims-overreach flag, not a condemnation. Missing proof is never
       "not-recommended". */
  const claimsHoldUp = evidencePts >= CLAIM_EVIDENCE_BAR;
  const legacyCosmeticTier: DerivedVerdict["tier"] =
    (contradictionFlags > 0 || fairnessFlags > 0 || hasBannedIngredient)
      ? "not-recommended"
      : boundaryFlags > 0
        ? "can-do-better"
        : total >= APPROVAL_BAR && claimsHoldUp && safetyVerifiable && !hasEndocrineFlag
          ? "approved"
          : total >= 65
            ? "mostly-clean"
            : "can-do-better";

  /* Pillar standing (flag ANALYSER_PILLAR_STANDING, off by default). With the flag off, `legacyCosmeticTier`
     above is used exactly as before. With it on, the standing follows the four pillars (src/lib/pillar-standing.ts,
     STAMPS.md); the hard flags, the drug detection and the drug-boundary cap decided above still apply. Good
     Standing keeps its internal split: `approved` only when the old strict bar also holds, so the headline
     "Claims hold up to the evidence" and pitch-stamp eligibility are unchanged. */
  let pillars: PillarOutcome[] | undefined;
  let pillarReason: string | null = null;
  let cosmeticTier: DerivedVerdict["tier"] = legacyCosmeticTier;
  if (isFlagOn(ANALYSER_FLAGS.pillarStanding)) {
    const hardOverride = contradictionFlags > 0 || fairnessFlags > 0 || hasBannedIngredient;
    const result = pillarStanding({
      review: r,
      inci,
      bannedCount: banned.length,
      claimsOutcome: contradictionFlags > 0 || fairnessFlags > 0 ? "hard" : boundaryFlags > 0 ? "boundary" : "none",
      hardOverride,
      boundaryOnly: !hardOverride && boundaryFlags > 0,
    });
    pillars = result.pillars;
    pillarReason = result.reason;
    const strictBar = hardFlags === 0 && total >= APPROVAL_BAR && claimsHoldUp && safetyVerifiable && !hasEndocrineFlag;
    cosmeticTier = result.standing === "Good Standing" ? (strictBar ? "approved" : "mostly-clean")
      : result.standing === "Not Recommended" ? "not-recommended"
      : "can-do-better";
  }

  const tier: DerivedVerdict["tier"] = isDrug ? "not-assessed" : cosmeticTier;

  const TIER_META: Record<DerivedVerdict["tier"], { label: string; headline: string }> = {
    "approved":         { label: "Good Standing",           headline: "Claims hold up to the evidence." },
    "mostly-clean":     { label: "Good Standing",           headline: "A well-made, transparent product; some claims rest on ingredient evidence rather than finished-product proof." },
    "can-do-better":    { label: "Room to Improve",         headline: "Nothing wrong here, but the proof and transparency don't yet match the claims." },
    "not-recommended":  { label: "Not Recommended",         headline: "Makes a claim its own ingredient list contradicts, or contains an ingredient prohibited in cosmetics." },
    "not-assessed":     { label: "Licensed Drug",           headline: "Regulated as a drug in India, not a cosmetic, so it is not scored on the Clean Sheet cosmetic standard." },
  };

  const headline = isDrug
    ? `Regulated as a drug in India (contains ${drugActives.join(", ")}), so it is assessed as a licensed medicine, not against the Clean Sheet cosmetic standard.`
    : tier === "not-recommended" && hasBannedIngredient
      ? `Contains an ingredient prohibited in cosmetics${banned[0] ? ` (${banned[0].name})` : ""}.`
      : tier === "not-recommended" && fairnessFlags > 0 && contradictionFlags === 0
        ? "Makes a skin-whitening or fairness claim, a category India (ASCI) treats as misleading and harmful."
        : tier === "not-recommended" && pillarReason
          ? pillarReason
          : tier === "mostly-clean" && hasEndocrineFlag && total >= APPROVAL_BAR
          ? `A well-made, transparent product, but it contains an ingredient flagged for endocrine activity${endocrineFlagged[0] ? ` (${endocrineFlagged[0].name})` : ""} - legal at its permitted concentration, which keeps it from meeting our strictest bar even though it still earns Good Standing.`
          : TIER_META[tier].headline;

  return {
    status: tier === "approved" ? "approved" : "not_approved",
    tier,
    tierLabel: TIER_META[tier].label,
    headline,
    gates,
    standard: pillars
      ? `${REVIEW_METHODOLOGY_VERSION} · four pillars · safety · irritation · transparency · compliance`
      : `${REVIEW_METHODOLOGY_VERSION} · safety · claims · evidence · formula`,
    ...(isDrug ? { isDrug, drugActives } : {}),
    ...(pillars ? { pillars, claimEvidencePct: Math.round((evidencePts / 20) * 100) } : {}),
  };
}

/* ═══════════════ Run ═══════════════ */
export type ProductReviewResult =
  | { type: "product-review"; review: ProductReview; verdict: DerivedVerdict }
  | { type: "disambiguation"; query: string; options: { name: string }[] }
  /** A nutraceutical or a prescription drug: not a cosmetic, so there is no review. Never stored, never listed (see unrated-kind.ts). */
  | { type: "unrated"; kind: UnratedKind; productName: string; brand: string }
  /** A URL that did not establish which product it is (an error page, a bare store link). Never stored, never listed. */
  | { type: "unidentified" }
  /** A search that is only a brand, or a kind of product ("Cetaphil", "Sunscreen"): the person is asked which product. Nothing is analysed, stored or listed (see specific-product.ts). */
  | NeedsProductResult
  /** The account has used today's new analyses (see analysis-cap.ts). Nothing was analysed. */
  | { type: "daily-limit" }
  | { type: "out_of_scope" }
  | { type: "error" };

/* ═══════════════ Product review repository ═══════════════
   Every review (any tier) is stored, keyed by the CANONICAL product slug, so
   any phrasing or URL that resolves to the same product serves the same stored
   review. L1 = in-memory; L2 = Supabase public.product_reviews. Defensive. */
/* L1 entries carry the time they were cached. Without a TTL, a warm serverless
   instance would serve a stored review forever, so an out-of-band DB repair
   (e.g. scripts/backfill-review-inci.mts fixing a missing INCI) would not surface
   until the instance recycled or the app redeployed. A short TTL bounds that
   staleness to minutes without a redeploy. In-app edits still call
   invalidateReviewCache for an immediate refresh. */
const REVIEW_CACHE = new Map<string, { result: ProductReviewResult; at: number }>();
const REVIEW_CACHE_TTL_MS = 5 * 60 * 1000; // 5 min, matches the page's ISR revalidate

/* Analyses that are returned but never saved (a pasted ingredient list; a result the model could only title with a
   placeholder) are remembered here for the same five minutes, so the same paste is instant. They are deliberately NOT in
   REVIEW_CACHE. That map is what getStored() reads, and getStored() backs the /analysis page, the de-dupe passes and
   retryStoredReviewImage(), which writes whatever it is given into product_reviews. The name the model chose for a pasted
   list is not a product's address: kept under it, the first person's analysis could be served to a second paste, or saved
   by a later typed query. This map is keyed on the text the person pasted, and only runProductReview reads it, so an
   unsaved analysis cannot be reached by any product slug. */
const UNSAVED_CACHE = new Map<string, { result: ProductReviewResult; at: number }>();
const UNSAVED_CACHE_MAX = 50; // the key is whatever a visitor pastes, so the map is bounded; the oldest entry goes first
const unsavedKey = (q: string): string => createHash("sha256").update(q.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()).digest("hex");

function getUnsaved(q: string): ProductReviewResult | null {
  const hit = UNSAVED_CACHE.get(unsavedKey(q));
  return hit && Date.now() - hit.at < REVIEW_CACHE_TTL_MS ? hit.result : null;
}

function rememberUnsaved(q: string, result: ProductReviewResult): void {
  const now = Date.now();
  for (const [key, entry] of UNSAVED_CACHE) if (now - entry.at >= REVIEW_CACHE_TTL_MS) UNSAVED_CACHE.delete(key);
  const key = unsavedKey(q);
  UNSAVED_CACHE.delete(key); // re-insert so the map stays in order of when each entry was made
  while (UNSAVED_CACHE.size >= UNSAVED_CACHE_MAX) UNSAVED_CACHE.delete(UNSAVED_CACHE.keys().next().value as string);
  UNSAVED_CACHE.set(key, { result, at: now });
}

/* Bump when the rubric/verdict logic changes so stale stored reviews are not served. */
export const RUBRIC_REV = "r7"; // r7: total code-summed from sections + claimEvidence capped to the finished-product evidence actually in claimMap + approval requires a retrieved INCI; r6: 4-tier stamp rename + code-verified hard-flag guardrails
/** Revisions a stored review may carry and still be served. A row is served when its `rubric_rev` is in
    this list, not only when it equals the current RUBRIC_REV, so a revision change can be deployed first
    and the rows re-stamped by `scripts/backfill-reviews.mts` afterwards without hiding any review in
    between. Today it holds only the current revision, so nothing changes. */
export const PILLAR_RUBRIC_REV = "r9"; // r9: standing from the four pillars (well 70, floor 50), see STAMPS.md
export const ACCEPTED_RUBRIC_REVS: readonly string[] = [RUBRIC_REV, PILLAR_RUBRIC_REV];
/** The revision to stamp on a row written now. It records which standing rule is in force: with the pillar
    standing flag off a row is stamped exactly as before; with it on, r9. Both are served. */
export const activeRubricRev = (): string => (isFlagOn(ANALYSER_FLAGS.pillarStanding) ? PILLAR_RUBRIC_REV : RUBRIC_REV);
export const isAcceptedRubricRev = (rev: unknown): boolean => typeof rev === "string" && ACCEPTED_RUBRIC_REVS.includes(rev);

import { RETRACTED_SLUGS } from "@/lib/retracted-slugs";
export { RETRACTED_SLUGS }; // the list itself is in retracted-slugs.ts

/** The "unrated" answer for a review that turns out to be a nutraceutical or a prescription drug, or null for a cosmetic. */
function unratedResultOf(
  review: Pick<ProductReview, "productName" | "brand" | "category" | "priceAcrossPlatforms">,
  /** While a new analysis runs, what the product page and its label artwork say. A stored review keeps neither. */
  read?: { pageText?: string; labelText?: string },
): Extract<ProductReviewResult, { type: "unrated" }> | null {
  const kind = unratedKindOf({ ...unratedInputOf(review), ...read });
  return kind ? { type: "unrated", kind, productName: review.productName, brand: review.brand ?? "" } : null;
}

/** A stored result as the API serves it: "unrated" when it is a nutraceutical or a prescription drug, else as stored. */
const servedAsStored = (r: ProductReviewResult): ProductReviewResult => (r.type === "product-review" && unratedResultOf(r.review)) || r;

/* Slugs of stored reviews that are not cosmetics. They get no review on their page and no place in a list, the sitemap or the stats. Read once for all of them from
   the few fields the classifier needs (the rest of a row is large), and kept for five minutes like the review cache. A database error leaves the last answer (or none),
   so a list shows everything rather than nothing. */
let UNRATED_SLUGS: { at: number; kinds: Map<string, UnratedKind> } | null = null;
export async function getUnratedSlugs(): Promise<Map<string, UnratedKind>> {
  if (UNRATED_SLUGS && Date.now() - UNRATED_SLUGS.at < REVIEW_CACHE_TTL_MS) return UNRATED_SLUGS.kinds;
  return sharedRead("unrated-slugs", PRODUCT_REVIEWS_TAG, readUnratedSlugs);
}

async function readUnratedSlugs(): Promise<Map<string, UnratedKind>> {
  const PAGE = 1000;
  const kinds = new Map<string, UnratedKind>();
  try {
    const db = createAdminClient();
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("product_reviews")
        .select("product_slug, product_name, category:result->review->>category, listing:result->review->priceAcrossPlatforms")
        .order("product_slug", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error || !data) throw error ?? new Error("no data");
      for (const r of data) {
        const kind = unratedKindOf(unratedInputOf({ productName: r.product_name as string, category: r.category as string | null, priceAcrossPlatforms: Array.isArray(r.listing) ? (r.listing as { note?: string | null }[]) : null }));
        if (kind) kinds.set(String(r.product_slug), kind);
      }
      if (data.length < PAGE) break;
    }
  } catch (e) {
    console.error("[unrated] could not read the repository", e instanceof Error ? e.message : e);
    return UNRATED_SLUGS?.kinds ?? kinds;
  }
  UNRATED_SLUGS = { at: Date.now(), kinds };
  return kinds;
}

/** The search, when it is only `brand` (or `brand` and a kind of product). The "kind of product only" reading was decided before the model was asked and is not decided again here. */
const brandOnlyQuery = (q: string, brand: string): NoSpecificProduct | null => {
  const names = queryNamesNoProduct(q, [brand]);
  return names?.reason === "brand-only" ? names : null;
};

/** Saved analyses whose brand and name hold every word typed, as the search box's own list finds them (product-suggest.ts), and that their page would serve.
    One more than MAX_TYPEAHEAD when there are more than that. An offer for the person to choose from, never an answer: see savedMatch for that. */
async function savedByWords(q: string, held: BrandCatalogue): Promise<ProductSuggestion[]> {
  const unrated = await getUnratedSlugs();
  return typeaheadMatches(
    held.rows, q,
    (row) => isAcceptedRubricRev(row.rubricRev) && !RETRACTED_SLUGS.has(row.slug) && !unrated.has(row.slug) && !resultNamesNoProduct(row.name, row.brand),
    MAX_TYPEAHEAD + 1,
  ).map(({ name, slug }) => ({ name, slug }));
}

/* A search that names no specific product (a brand alone, a kind of product: see specific-product.ts) is answered with a question, not an analysis: which product?
   The brand is named in it only when the person typed it, never a brand the model chose. When we hold analyses of that brand they are offered, but only
   those the product page would serve (current rubric, not retracted, a cosmetic). Nothing here writes anything. */
async function needsProductResult(no: NoSpecificProduct, q: string, catalogue?: BrandCatalogue, offerSaved = false): Promise<NeedsProductResult> {
  const held = catalogue ?? (await getBrandCatalogue());
  const brand = brandTyped(no, q);
  const unrated = brand ? await getUnratedSlugs() : null;
  // No brand was typed, but the words may still pick out a product we hold ("green sunscreen"). One word, or words that fit many products, picks out none.
  const picked = offerSaved && !brand && q.trim().split(/\s+/).length >= 2 ? await savedByWords(q, held) : [];
  return {
    type: "needs-product",
    query: q,
    brand,
    suggestions: picked.length ? (picked.length <= MAX_TYPEAHEAD ? picked : []) : suggestionsFor(held, brand, (row) => isAcceptedRubricRev(row.rubricRev) && !RETRACTED_SLUGS.has(row.slug) && !unrated?.has(row.slug)),
  };
}

/* Verdict logic lives in code, so always re-derive it when serving a stored
   review - verdict rule changes then apply without re-running the model. The
   review's `total`/`label` are re-summed from the sections at the same time, so a
   row stored before code-authoritative scoring self-heals on read: the displayed
   total and the tier badge are both the current code sum, no backfill required. */
function withFreshVerdict(r: ProductReviewResult): ProductReviewResult {
  if (r.type !== "product-review") return r;
  const clean = stripCiteTags(r.review);
  const review = { ...clean, scores: reconcileReviewScores(clean).scores };
  return { ...r, review, verdict: deriveVerdict(review) };
}

type StoredRow = { result: unknown; rubric_rev: string | null } | null;

/** One product's stored row, straight from the database. Throws on a database error so a failure is never cached. */
async function readStoredRow(slug: string): Promise<StoredRow> {
  const { data, error } = await createAdminClient()
    .from("product_reviews").select("result, rubric_rev")
    .eq("product_slug", slug).maybeSingle();
  if (error) throw error;
  return (data as StoredRow) ?? null;
}

/* The row is cached across every page and serverless instance (see data-cache.ts), so crawlers walking the
   /analysis pages no longer pull each ~13 KB analysis out of Supabase on every regeneration. Saving a review,
   or any admin edit, busts PRODUCT_REVIEWS_TAG. */
let storedRowCache: ((slug: string) => Promise<StoredRow>) | null = null;
const cachedStoredRow = (slug: string) =>
  (storedRowCache ??= unstable_cache(readStoredRow, ["stored-review-row-v1"], {
    tags: [PRODUCT_REVIEWS_TAG],
    revalidate: CATALOGUE_TTL_S,
  }))(slug);

async function getStoredRow(slug: string): Promise<StoredRow> {
  try {
    return await cachedStoredRow(slug);
  } catch {
    // No Next data cache here (tests, scripts) or the read failed: read directly once.
    return readStoredRow(slug);
  }
}

async function getStored(slug: string, strict = false): Promise<ProductReviewResult | null> {
  if (RETRACTED_SLUGS.has(slug)) return null;
  const mem = REVIEW_CACHE.get(slug);
  if (mem && Date.now() - mem.at < REVIEW_CACHE_TTL_MS) return withFreshVerdict(mem.result);
  try {
    const data = await getStoredRow(slug);
    if (data?.result && isAcceptedRubricRev(data.rubric_rev)) {
      const r = data.result as ProductReviewResult;
      REVIEW_CACHE.set(slug, { result: r, at: Date.now() });
      return withFreshVerdict(r);
    }
  } catch (e) {
    if (strict) throw e;
    /* repository unavailable */
  }
  return null;
}

/** Public: fetch a stored review by canonical slug WITHOUT re-running the engine.
    Powers the permanent /analysis/[slug] product page for repository products.
    `strict` rethrows a database error instead of returning null: the ISR-cached
    review page uses it so a transient outage is never cached as a 404. */
export async function getStoredReview(slug: string, opts?: { strict?: boolean }): Promise<ProductReviewResult | null> {
  return getStored(slug, opts?.strict);
}

/** An admin-pinned image must survive a fresh re-review, so we read it straight
    from the stored row IGNORING the rubric gate (a RUBRIC_REV bump forces a fresh
    run, but the human-corrected photo underneath it still stands). Returns the
    locked URL only when `imageLocked` is set. */
async function getPinnedImage(slug: string): Promise<string | null> {
  try {
    const { data } = await createAdminClient()
      .from("product_reviews").select("result").eq("product_slug", slug).maybeSingle();
    const rv = (data?.result as ProductReviewResult | undefined);
    const review = rv && rv.type === "product-review" ? rv.review : undefined;
    if (review?.imageLocked && review.imageUrl) return review.imageUrl;
  } catch { /* repository unavailable */ }
  return null;
}

/** Drop a slug from the in-memory L1 cache so the next read re-fetches from the
    DB. Called after an admin edits/removes a review so the change shows without a
    redeploy (within the same server instance). */
export function invalidateReviewCache(slug: string): void {
  REVIEW_CACHE.delete(slug);
  bustCatalogueCache(PRODUCT_REVIEWS_TAG);
}

async function store(slug: string, raw: ProductReviewResult): Promise<void> {
  const result = stripCiteTags(raw);
  REVIEW_CACHE.set(slug, { result, at: Date.now() });
  if (result.type !== "product-review") return;
  try {
    await createAdminClient().from("product_reviews").upsert(
      {
        product_slug: slug,
        product_name: result.review.productName,
        brand: result.review.brand,
        tier: result.verdict.tier,
        image_url: result.review.imageUrl ?? null,
        result,
        rubric_rev: activeRubricRev(),
        reviewed_at: result.review.reviewedAt ?? new Date().toISOString(),
      },
      { onConflict: "product_slug" },
    );
    bustCatalogueCache(PRODUCT_REVIEWS_TAG);
    invalidateBrandCatalogue();
  } catch { /* repository unavailable */ }
}

/** Revisit image sources for an image-less stored review when a shopper runs it
    again. A day cooldown prevents repeated failed scrapes on every page view. */
async function retryStoredReviewImage(
  slug: string,
  stored: ProductReviewResult,
  query: string,
): Promise<ProductReviewResult> {
  if (stored.type !== "product-review" || stored.review.imageUrl || stored.review.imageLocked) return stored;
  const lastAttempt = Date.parse(stored.review.imageRetryAt ?? "");
  if (Number.isFinite(lastAttempt) && Date.now() - lastAttempt < 24 * 60 * 60 * 1000) return stored;

  const retryAt = new Date().toISOString();
  const pick = await findProductReviewImage(
    stored.review.brand,
    stored.review.productName,
    stored.review.productPageUrl ?? (isURL(query) ? query : undefined),
  );
  const review: ProductReview = { ...stored.review, imageRetryAt: retryAt };
  if (pick) {
    review.imageUrl = pick.url;
    review.imageSource = pick.source;
    review.imageConfidence = pick.confidence;
    const refreshed = { ...stored, review };
    await store(review.productSlug ?? slug, refreshed);
    if (refreshed.verdict.status === "approved") {
      await upsertVerifiedProduct({
        slug: review.productSlug ?? slug,
        productName: review.productName,
        brand: review.brand,
        score: review.scores.total,
        scoreLabel: review.scores.label,
        integrityScore: null,
        imageUrl: pick.url,
        summary: review.verdict?.cleanSheetTakeaway || review.priceInsight || "",
        usageGuidance: null,
        verifiedAt: review.reviewedAt || retryAt,
        methodologyVersion: review.methodologyVersion ?? REVIEW_METHODOLOGY_VERSION,
      });
    }
    return refreshed;
  }

  const refreshed = { ...stored, review };
  await store(review.productSlug ?? slug, refreshed);
  return refreshed;
}

/** Public lookup for pages that overlay tiers (e.g. /brands). */
/** Whether a stored review is served at this slug: an accepted-rubric row that is not retracted. Unlike the other readers this does
    NOT swallow a database error: it throws, so a failed lookup renders a 500 (not cached) instead of a 404 that would tell Google
    the page is gone. Used by /analysis/[slug]/layout.tsx to answer a missing review with a real HTTP 404 before the page streams. */
export async function storedReviewExists(slug: string): Promise<boolean> {
  if (RETRACTED_SLUGS.has(slug)) return false;
  const mem = REVIEW_CACHE.get(slug);
  if (mem && Date.now() - mem.at < REVIEW_CACHE_TTL_MS) return true;
  const { data, error } = await createAdminClient()
    .from("product_reviews").select("rubric_rev").eq("product_slug", slug).maybeSingle();
  if (error) throw error;
  return !!data && isAcceptedRubricRev(data.rubric_rev);
}

export async function getStoredReviewTier(slug: string): Promise<string | null> {
  if (RETRACTED_SLUGS.has(slug)) return null;
  try {
    const { data } = await createAdminClient()
      .from("product_reviews").select("tier, rubric_rev").eq("product_slug", slug).maybeSingle();
    return isAcceptedRubricRev(data?.rubric_rev) ? (data!.tier as string) : null;
  } catch {
    return null;
  }
}

export interface StoredReviewSummary {
  productSlug: string;
  productName: string;
  brand: string;
  tier: string;
  imageUrl: string | null;
  reviewedAt: string;
}

/** Repository listing for /brands: every product the community has had reviewed. */
export async function listStoredReviews(limit = 60): Promise<StoredReviewSummary[]> {
  try {
    const { data } = await createAdminClient()
      .from("product_reviews")
      .select("product_slug, product_name, brand, tier, image_url, reviewed_at")
      .in("rubric_rev", [...ACCEPTED_RUBRIC_REVS])
      .order("reviewed_at", { ascending: false })
      .limit(limit);
    const unrated = await getUnratedSlugs();
    return (data ?? []).filter((r) => !RETRACTED_SLUGS.has(String(r.product_slug)) && !unrated.has(String(r.product_slug))).map((r) => ({
      productSlug: String(r.product_slug),
      productName: String(r.product_name ?? ""),
      brand: String(r.brand ?? ""),
      tier: String(r.tier ?? "can-do-better"),
      imageUrl: (r.image_url as string | null) ?? null,
      reviewedAt: String(r.reviewed_at ?? ""),
    }));
  } catch {
    return [];
  }
}

type FullRow = { product_slug: string; product_name: string | null; brand: string | null; reviewed_at: string | null; result: unknown };

/** Every published analysis in full, newest first: about 5 MB, the heaviest read on the site. The tiles and the review index both need it, so they share one
    read (sharedRead) instead of each making its own. Pages through the table because PostgREST caps one response at 1,000 rows. Throws on a database error. */
const readFullReviews = () => sharedRead("full-reviews", PRODUCT_REVIEWS_TAG, async (): Promise<FullRow[]> => {
  const PAGE = 1000;
  const db = createAdminClient();
  const rows: FullRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("product_reviews")
      .select("product_slug, product_name, brand, reviewed_at, result")
      .in("rubric_rev", [...ACCEPTED_RUBRIC_REVS])
      .order("reviewed_at", { ascending: false })
      .order("product_slug", { ascending: true }) // a fixed order for equal dates, so no row is missed or repeated between pages
      .range(from, from + PAGE - 1);
    if (error) throw error; // never cache a failed or partial read
    if (!data) break;
    rows.push(...(data as FullRow[]));
    if (data.length < PAGE) break;
  }
  return rows;
});

/** The same rows by slug, without the analyses: a small read, for when the pills page is off. */
async function readReviewNames(): Promise<Omit<FullRow, "result">[]> {
  const PAGE = 1000;
  const db = createAdminClient();
  const rows: Omit<FullRow, "result">[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("product_reviews")
      .select("product_slug, product_name, brand, reviewed_at")
      .in("rubric_rev", [...ACCEPTED_RUBRIC_REVS])
      .order("product_slug", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error; // never cache a failed or partial read
    if (!data) break;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return rows;
}

/** Every published review's slug, name, brand and reviewed date, for the sitemap
    and the crawlable /brands directory. Pages through
    the table because PostgREST silently caps one response at 1,000 rows, so a
    single `.limit(5000)` would quietly truncate the sitemap once the repository
    grows past that. Same gating as listStoredReviews (current rubric, not retracted). */
type ReviewIndexEntry = { slug: string; productName: string; brand: string; reviewedAt: string; outOfSearch?: boolean };

/* The site stats and sitemaps read this on every regeneration, and with the pills page on it pulls every stored
   analysis (~2 MB). Cached across pages and instances (see data-cache.ts); a failed read is never stored. */
let reviewIndexCache: (() => Promise<ReviewIndexEntry[]>) | null = null;
export async function listReviewIndex(): Promise<ReviewIndexEntry[]> {
  try {
    return await (reviewIndexCache ??= unstable_cache(buildReviewIndex, ["review-index-v1"], {
      tags: [PRODUCT_REVIEWS_TAG],
      revalidate: CATALOGUE_TTL_S,
    }))();
  } catch {
    // No Next data cache here (tests, scripts) or the read failed: read directly once.
    try { return await buildReviewIndex(); } catch { return []; }
  }
}

async function buildReviewIndex(): Promise<ReviewIndexEntry[]> {
  // With the pills page on, a page we could not rate is kept out of search (noindex), so the sitemap must not list it: a listed URL that says noindex is a
  // contradiction search engines report as an error. Reading each review is only done then.
  const pillsOn = isFlagOn(ANALYSER_FLAGS.pillsPage);
  // Started together, so this joins a full read the tiles have already begun instead of arriving after it has ended.
  const [unrated, rows, pills] = await Promise.all([
    getUnratedSlugs(),
    pillsOn
      ? readFullReviews().then((full): (Omit<FullRow, "result"> & { result?: unknown })[] => [...full].sort((a, b) => (a.product_slug < b.product_slug ? -1 : a.product_slug > b.product_slug ? 1 : 0)))
      : readReviewNames().then((names): (Omit<FullRow, "result"> & { result?: unknown })[] => names),
    pillsOn ? import("@/lib/pills-for-review") : null,
  ]);
  const out: ReviewIndexEntry[] = [];
  for (const r of rows) {
    // Retracted reviews and nutraceuticals / prescription drugs are never listed; of the rest, a page we could not rate is listed but marked out of search.
    if (RETRACTED_SLUGS.has(String(r.product_slug)) || unrated.has(String(r.product_slug))) continue;
    let hidden = false;
    if (pills) {
      const stored = r.result as ProductReviewResult | null | undefined;
      try {
        if (stored && stored.type === "product-review") hidden = pills.keepOutOfSearch(pills.pillsFor(stored.review, deriveVerdict(stored.review)).model.pill.key);
      } catch { /* a review we cannot read stays listed, as before */ }
    }
    out.push({
      slug: String(r.product_slug),
      productName: String(r.product_name ?? ""),
      brand: String(r.brand ?? ""),
      reviewedAt: String(r.reviewed_at ?? ""),
      ...(hidden ? { outOfSearch: true } : {}),
    });
  }
  return out;
}

/** Lifetime repository totals for the /brands stats strip. Deliberately
    decoupled from listRepositoryCatalogueProducts's `limit` (default 60): that
    limit caps the tiles actually rendered, so deriving "products analysed"
    from that same capped array makes the count plateau once the repository
    grows past it. This queries brand/slug only (no `result` jsonb) across the
    whole table, so it stays cheap even as the count grows. */
export async function getRepositoryStats(): Promise<{ productCount: number; brandSlugs: string[] }> {
  try {
    const { data } = await createAdminClient()
      .from("product_reviews")
      .select("product_slug, brand")
      .in("rubric_rev", [...ACCEPTED_RUBRIC_REVS]);
    const unrated = await getUnratedSlugs();
    const rows = (data ?? []).filter((r) => !RETRACTED_SLUGS.has(String(r.product_slug)) && !unrated.has(String(r.product_slug)));
    const brandSlugs = new Set(rows.map((r) => slugify(String(r.brand ?? ""), "")));
    return { productCount: rows.length, brandSlugs: [...brandSlugs] };
  } catch {
    return { productCount: 0, brandSlugs: [] };
  }
}

/** Resolve a live review's free-text `category` against the controlled
    taxonomy, so /brands filters (which only recognise exact taxonomy labels)
    can pick these products up. Returns the normalized category label plus a
    subCategory when the match happens to land on a specific product type
    rather than its parent category. */
function normalizeReviewCategory(raw: string): { category: string; subCategory?: string } {
  const matched = findTaxonomyMatch(raw);
  if (!matched) return { category: raw };
  if (matched.family === "product_type") {
    const parent = matched.parent_id ? getTaxonomyItem(matched.parent_id) : undefined;
    return { category: parent?.label ?? raw, subCategory: matched.label };
  }
  if (matched.family === "product_category") {
    return { category: matched.label };
  }
  return { category: raw };
}

/** Normalize free-text phrases (e.g. consumerSuitability.bestFor/avoidIf) into
    controlled taxonomy labels for a given family, dropping anything that
    doesn't resolve - the filter panel only recognises exact taxonomy labels. */
function taxonomyLabelsForFamily(raw: string[], family: "suitability" | "caution"): string[] {
  const out = new Set<string>();
  for (const phrase of raw) {
    const matched = findTaxonomyMatch(phrase);
    if (matched?.family === family) out.add(matched.label);
  }
  return [...out];
}

/** Repository products mapped into the static-catalogue tile format, so live
    reviews sit in the /brands grid exactly like curated products. Tiles link
    to the stored review (there is no static detail page for them). */
type CatalogueTile = import("@/data/brands/types").ProductScorecard;

/* Cached across every page and serverless instance (see data-cache.ts). A failed
   read throws inside the cache so it is never stored; the wrapper turns it into []. */
let repoCatalogueCache: ((limit: number) => Promise<CatalogueTile[]>) | null = null;
const cachedRepositoryCatalogue = (limit: number) =>
  (repoCatalogueCache ??= unstable_cache(
    (n: number) => buildRepositoryCatalogueProducts(n),
    ["repo-catalogue-v1"],
    { tags: [PRODUCT_REVIEWS_TAG], revalidate: CATALOGUE_TTL_S },
  ))(limit);

export async function listRepositoryCatalogueProducts(limit = 60): Promise<CatalogueTile[]> {
  try {
    return await cachedRepositoryCatalogue(limit);
  } catch {
    // No Next data cache here (tests, scripts) or the read failed: read directly once.
    try { return await buildRepositoryCatalogueProducts(limit); } catch { return []; }
  }
}

async function buildRepositoryCatalogueProducts(limit: number): Promise<CatalogueTile[]> {
  {
    const rows = (await readFullReviews()).slice(0, limit);

    const tierToLegacy: Record<string, "Excellent" | "Good" | "Fair" | "Concern"> =
      { "approved": "Excellent", "mostly-clean": "Good", "can-do-better": "Fair", "not-recommended": "Concern" };
    const num = (s: string | undefined): number | undefined => {
      const m = String(s ?? "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
      return m ? parseFloat(m[1]) : undefined;
    };

    // Pills page (flag): each tile also carries the pill and the At a glance ticks its page shows, built from the same decision. Loaded here, not at
    // the top of the file, so the engine does not pull the page model in with it. With the flag off nothing is added and the tile is exactly today's.
    const pillFor = isFlagOn(ANALYSER_FLAGS.pillsPage) ? (await import("@/lib/listing-pill")).listingPill : null;

    // Rows arrive newest-first: only the latest 5 arrivals (still within 30
    // days) wear the NEW badge.
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    return rows.flatMap((row, idx) => {
      if (RETRACTED_SLUGS.has(String(row.product_slug))) return [];
      const res = row.result as { review?: ProductReview; verdict?: DerivedVerdict } | null;
      const rv = res?.review;
      if (!rv?.productName) return [];
      // Not a cosmetic (a nutraceutical, a prescription drug): no tile.
      if (unratedKindOf(unratedInputOf(rv))) return [];
      // Re-derive the tier AND re-sum the score from current logic so scoring /
      // approval-rule changes apply to already-stored reviews without re-running
      // the batch (this read path bypasses withFreshVerdict).
      const codeScore = reconcileReviewScores(rv).scores.total;
      const verdict = deriveVerdict(rv);
      const tier = verdict.tier;
      const newArrival = idx < 5 && Date.now() - new Date(String(row.reviewed_at ?? 0)).getTime() < THIRTY_DAYS;
      const { category, subCategory } = normalizeReviewCategory(rv.category ?? "");
      return [{
        productName: rv.productName,
        slug: String(row.product_slug),
        brand: rv.brand ?? "",
        brandSlug: slugify(rv.brand ?? "", ""),
        priceRange: rv.priceRange || rv.lowestPrice || "",
        productType: "leave-on" as const,
        concern: rv.category ?? "",
        summary: rv.verdict?.cleanSheetTakeaway ?? "",
        score: codeScore,
        scoreLabel: tierToLegacy[tier] ?? "Fair",
        targetUser: rv.targetUser ?? "",
        image: rv.imageUrl ?? "",
        pillars: [],
        keyActives: (rv.keyActivesRead ?? []).map((a) => ({
          name: a.name,
          function: a.function,
          concentrationConfidence: a.concentrationConfidence,
        })),
        ingredients: (rv.inciIngredients ?? []).map((name) => ({ name, note: "", flag: "ok" as const })),
        suitabilityTags: taxonomyLabelsForFamily(rv.consumerSuitability?.bestFor ?? [], "suitability"),
        cautionTags: taxonomyLabelsForFamily(rv.consumerSuitability?.avoidIf ?? [], "caution"),
        pass_badges: [],
        warn_badges: [],
        info_badges: [],
        indiaContext: "",
        analyzedAt: rv.reviewedAt ?? String(row.reviewed_at ?? ""),
        category,
        subCategory,
        price: num(rv.lowestPrice) ?? num(rv.priceRange),
        pricePerUnit: num(rv.pricePerMl),
        sizeUnit: "ml",
        claimsMade: (rv.claimMap ?? []).slice(0, 8).map((c) => c.text),
        freshReview: true,
        reviewTier: tier,
        ...(pillFor ? pillFor(rv, verdict) ?? {} : {}),
        newArrival,
      }];
    });
  }
}

/* A model call that came back without grounding (no web search behind it) is asked again, up to this many more times, as the re-runs do (they allow three
   attempts in all). The shopper never sees this and never sees a failure for it: whatever the last try returns is kept, and an answer that is still without a
   web search is stored and shown as before, with researchLog.grounded false (the re-runs can replace it later). /api/review is cut off at 180 s and a whole
   analysis takes 80-106 s, so no retry starts once RETRY_STARTS_BEFORE_MS of the request has gone. */
/** The longest the whole ingredient-source lookup (Decoder, brand page, Nykaa) may take; each read inside it is capped on its own (`READ_CAP_MS`). */
const PEER_LOOKUP_MS = 40_000;
const GROUNDING_RETRIES = 2;
const RETRY_STARTS_BEFORE_MS = 75_000;
/* A retry is only ever a bonus. It is abandoned, and the answer already in hand is kept, if it throws or is still running this long after the request began,
   which leaves the rest of the 180 s for scoring and storing. A retry can therefore never turn a usable answer into an error or a timeout. */
const RETRY_DEADLINE_MS = 140_000;

/** `work`'s result, or null if it throws or has not finished within `ms`. */
export async function withinMs<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work.catch(() => null),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), Math.max(ms, 0)); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function getReusableStored(slug: string): Promise<ProductReviewResult | null> {
  const result = await getStored(slug);
  if (result?.type === "product-review" && result.review.inciIngredients?.length === 0 && !(result.review.ingredientReads?.length)) return null;
  return result;
}

/** A Decoder page resolved by name, as a candidate list that competes with the brand's page and Nykaa's. A quote cut short cannot anchor a list, so it does not compete. */
function decoderAsPage(inci: INCIResult, statements: string[] = []): import("@/lib/inci-from-page").PageINCI {
  const contested = entriesDisagree(inci.ingredients, inci.siblings ?? []).length > 0 || brandSaysFree(inci.ingredients, statements).length > 0;
  return { ingredients: inci.ingredients, source: inci.source, quote: inci.sourceQuoteTruncated ? undefined : inci.sourceQuote, pageTitles: [inci.pageTitle ?? inci.productName], siteName: "INKEE Decoder", trust: 3, origin: "decoder", ...(contested ? { contested } : {}) };
}

/** A free-from claim whose subject is a held-back ingredient is not shown to be false: the list that named it may be another formula. A red flag the model raised on
    it becomes "needs proof" (medium), with no ASCI concern. Other claims are unchanged. Exported for tests. */
export function withDoubtedClaimsSettled(review: ProductReview, doubts: ListDoubt[]): ProductReview {
  if (!doubts.length || !Array.isArray(review.claimMap)) return review;
  const claimMap = review.claimMap.map((c) => {
    if (!isFreeFromClaim(c.text)) return c;
    const subjects = freeFromSubjects(c.text);
    const hit = doubts.find((d) => subjects.some((s) => s.covers.test(d.ingredient.trim())));
    if (!hit) return c;
    const flagged = c.riskLevel === "red-flag" || c.riskLevel === "very-high" || c.riskLevel === "high" || c.asciConcern;
    if (!flagged) return c;
    return { ...c, riskLevel: "medium" as const, asciConcern: false, asciNote: null, inciFlagVoided: true, evidenceNote: hit.detail };
  });
  return { ...review, claimMap };
}

/** Why a third-party list's ingredient cannot be taken as stated (src/lib/list-doubts.ts): other INKEE entries for the product do not list it, or the brand's
    own words (`statements`: the product's name, its free-from claims) say the product is free of it. Empty for the brand's own page and the owner's typed list. */
function listDoubtsFor(ingredients: string[], origin: string | undefined, siblings: INCIResult["siblings"], statements: string[]): ListDoubt[] {
  if (!ingredients.length || !isThirdPartyOrigin(origin)) return [];
  return mergeDoubts(entriesDisagree(ingredients, siblings ?? []), brandSaysFree(ingredients, statements));
}

/** How an admin re-analyses one stored product (/api/admin/reanalyse): `fresh` ignores the stored analysis and the brand-only ask, `ownerList` is an ingredient
    list the admin typed from the pack (used, like an owner-supplied entry, only when no primary source gives one), and `save: false` returns the result without
    writing or remembering anything, so the caller checks it and writes it to the product's own row. Shopper searches pass none of these. */
export interface RunOptions {
  fresh?: boolean;
  ownerList?: import("@/lib/inci-from-page").PageINCI;
  save?: boolean;
  /** A shopper's search: before a new analysis, offer the saved ones that hold every word typed. Off once the person has said none of them is theirs, and for scripts. */
  offerSaved?: boolean;
  /** Asked before a new analysis is run, and told when one was made. A product we already hold never reaches it. */
  gate?: import("@/lib/analysis-cap").NewAnalysisGate;
}

export async function runProductReview(query: string, opts: RunOptions = {}): Promise<ProductReviewResult> {
  const startedAt = Date.now();
  // A sponsored Amazon link is read as the product page it wraps, so the name, the slug and the ingredient search all come from the product (src/lib/retailer-pages.ts).
  const q = unwrapAdRedirect(query.trim());
  if (!q) return { type: "error" };
  const save = opts.save !== false;

  // A search that is only a brand ("Cetaphil") or a kind of product ("Sunscreen") asks which product, before anything is looked up, analysed or saved: left to the model it
  // names a product of its own ("M .Y Sunscreen"), and that was saved and listed. The exception is a search that is exactly the name of a product we hold.
  if (!opts.fresh && (isURL(q) || !looksLikeInciList(q))) {
    const held = await getBrandCatalogue();
    const match = savedMatch(q, held.rows.filter(row => isAcceptedRubricRev(row.rubricRev) && !RETRACTED_SLUGS.has(row.slug)));
    if (match && !resultNamesNoProduct(match.name, match.brand)) {
      // Return before any retailer fetch, ingredient search, image retry or paid analysis.
      const stored = await getReusableStored(match.slug);
      if (stored) return servedAsStored(stored);
    }
    if (!isURL(q)) {
      const names = queryNamesNoProduct(q, knownBrandNames(held));
      if (names && !namesStoredProduct(q, held.rows)) return needsProductResult(names, q, held, opts.offerSaved);
      // "SkinInspired The Green Sunscreen" is not the whole saved name, so savedMatch rightly refuses to pick; the person can (owner, 2026-12-25).
      const saved = opts.offerSaved ? (await savedByWords(q, held)).slice(0, MAX_TYPEAHEAD) : [];
      if (saved.length) return { type: "needs-product", query: q, brand: null, suggestions: saved, canAnalyse: true };
    }
  }

  // The same pasted list (or typed text) asked again within minutes: it was analysed but not saved, so it is not in the repository to be found there.
  if (!opts.fresh && !isURL(q)) {
    const unsaved = getUnsaved(q);
    if (unsaved) return servedAsStored(withFreshVerdict(unsaved));
  }

  // ── Resolve the product to ONE canonical identity ──
  // Name queries: resolve on INCIDecoder (ambiguous → ask, don't guess).
  // URLs: scrape the page, take its product name, then resolve the same way.
  let inci: INCIResult | null = null;
  // When INCIDecoder has no entry for the product (common for Indian brands and
  // anything launched recently), the full INCI is still usually printed on the
  // brand's own PDP. This holds that page-scraped list so the review grades
  // against the real ingredients instead of reporting "INCI not available".
  let pageInci: import("@/lib/inci-from-page").PageINCI | null = null;
  let pageExcerpt = "";
  let capturedPageText = "";
  let capturedPageTitle = "";
  let capturedPageAt = "";
  let completePageCapture = false;
  let evidenceBlock = "";
  /** What the vision pass read off the page's label artwork (Drug Facts, Rx), filled in by imageEvidenceBlock. */
  const labelRead: { labelText?: string } = {};
  let pageName: string | null = null;

  if (isURL(q)) {
    // A block, error or store-front page is not the product page: it is read again in a browser, and if that is blocked too there is no page (src/lib/product-page.ts).
    const page = (await fetchProductPage(q))?.markdown ?? null;
    if (page) pageName = titleFromMarkdown(page);
    // This URL can itself be an analyser failure page. Its title and slug are
    // explicit evidence that no product identity was recovered; do not feed
    // that failure text to the model or let it create a repository row.
    if (identityPlaceholder(pageName) && !hasDescriptiveProductPath(q)) {
      return { type: "unidentified" };
    }
    if (page) {
      pageExcerpt = productBodyExcerpt(page);
      capturedPageText = productBodyExcerpt(page, 60000);
      capturedPageTitle = pageName ?? "";
      capturedPageAt = new Date().toISOString();
      completePageCapture = page.length < 60000 && capturedPageText.length < 60000;
      if (pageName) inci = (await resolveINCI(pageName)).chosen;
      // A pasted retailer page is not read for its list here. Ingredient acquisition below looks at the brand site, Decoder and Nykaa first; another
      // retailer's list (this page's included) is used only when none of them gives one (src/lib/brand-inci.ts, owner decision 2026-11-19).

      // Brand-published evidence: follow report/study/certificate links and read them.
      const links = evidenceLinksFromMarkdown(page, q);
      const docs: string[] = [];
      for (const link of links.slice(0, 2)) {
        const doc = await fetchPageMarkdown(link, 20000);
        if (doc) docs.push(`SOURCE: ${link}\n${productBodyExcerpt(doc, 4000)}`);
      }
      if (docs.length) {
        evidenceBlock = `\n\nBRAND-PUBLISHED EVIDENCE (linked from the product page - read carefully; a real test report here counts as finished-product evidence, Level 4, or Level 5 if an independent lab is named; extract sample size, method, duration, endpoint):\n${docs.join("\n---\n")}`;
      }
    }
  } else {
    const resolution = await resolveINCI(q);
    if (resolution.ambiguous) {
      return { type: "disambiguation", query: q, options: resolution.distinct.map((d) => ({ name: d.name })) };
    }
    inci = resolution.chosen;
  }

  // ── Repository: same product ⇒ same stored review ──
  const slug = inci?.slug ?? slugify(isURL(q) ? (pageName ?? q) : q, "");
  const stored = opts.fresh ? null : await getReusableStored(slug);
  if (stored) {
    // A nutraceutical or a prescription drug stored before we drew the line: answer "unrated" now, with no image retry and nothing written back.
    const notACosmeticYet = stored.type === "product-review" ? unratedResultOf(stored.review) : null;
    if (notACosmeticYet) return notACosmeticYet;
    const retried = await retryStoredReviewImage(slug, stored, q);
    if (retried.type === "product-review" && isURL(q) && capturedPageText && titleIdentifiesProduct(capturedPageTitle, retried.review.brand, retried.review.productName)) {
      const review = { ...retried.review };
      const evidence = evidenceForReview(review);
      const ingredients = review.inciIngredients ?? [];
      review.productPageChecks = buildProductPageChecks({
        pageText: capturedPageText,
        pageTitle: capturedPageTitle,
        productCategory: review.category,
        sourceUrl: q,
        capturedAt: capturedPageAt,
        completeCapture: completePageCapture,
        ingredients,
        reliableIngredientList: ingredients.length >= 3 && !review.inciEvidence?.quoteTruncated && isAnchored(evidence) && evidence.captureTrust >= 3,
      });
      const result = { ...retried, review, verdict: deriveVerdict(review) };
      await store(slug, result);
      return result;
    }
    return retried;
  }

  // Everything below is a new, paid analysis: the account needs a place in today's cap (src/lib/analysis-cap.ts).
  if (opts.gate && !(await opts.gate.start())) return { type: "daily-limit" };

  // Always try a primary ingredient source before asking the model to analyse.
  // Retailer URL slugs often carry a cleaner product identity than marketing-heavy titles.
  const ingredientQuery = isURL(q) ? productNameHintFromURL(q) || pageName || q : q;
  if (!inci && ingredientQuery !== pageName) {
    const resolved = await resolveINCI(ingredientQuery);
    if (!resolved.ambiguous) inci = resolved.chosen;
  }
  const brandHint = ingredientQuery.split(/\s+/)[0] ?? "";
  // What the product is called where the brand or the shopper named it, read for a free-from promise ("Oxybenzone & OMC Free") a third-party list breaks.
  const nameStatements = [...(isURL(q) ? [] : [q]), ...(pageName ? [pageName] : [])];
  // A name search can only guess the brand from its first word, which can reject the brand's own page ("Juicy" vs juicychemistry.com).
  // Remember what this lookup was shown so the second lookup, once the brand is known, can judge those pages again.
  const firstLookup = recordCandidates(defaultBrandInciDeps);
  // INKEE Decoder, the brand's own page and the Nykaa product page are searched together as equals; the most complete list wins and the lists that lost are recorded
  // (owner decision, 2026-10-30). The Decoder page resolved by name competes as one of them.
  let inciAlternatives: InciAlternative[] | undefined;
  // The web research runs beside the lookup, so it adds little or no time. It never rejects.
  const researchName = inci?.productName ?? ingredientQuery;
  const researching = isFlagOn(ANALYSER_FLAGS.researchStep)
    ? Promise.all([researchProduct(researchName, isURL(q) ? q : undefined), findOutsideTests(researchName)])
    : Promise.resolve([null, null] as const);
  // A Nykaa page is rendered in a browser, which takes 15 to 40 s: the whole lookup is bounded so it can never eat the analysis's time (a lookup that overruns finds nothing, as one that fails does).
  pageInci = await withinMs(findBrandInci(ingredientQuery, brandHint, isURL(q) ? q : undefined, firstLookup.deps, inci ? [decoderAsPage(inci, nameStatements)] : []), PEER_LOOKUP_MS);
  if (pageInci && inci && pageInci.source === inci.source) { inciAlternatives = pageInci.alternatives; pageInci = null; } // the Decoder list won: `inci` stays the answer

  // Ground the model in whichever real INCI we retrieved: INCIDecoder first, else
  // the list read off the brand's product page.
  const groundTruth: INCIResult | null = pageInci
    ? { productName: inci?.productName ?? pageName ?? q, slug: inci?.slug ?? "", ingredients: pageInci.ingredients, tags: inci?.tags ?? [], source: pageInci.source, imageUrl: inci?.imageUrl ?? null, sourceQuote: pageInci.quote }
    : inci;
  const originOf = (page: typeof pageInci): string | undefined => (page ? page.origin : inci ? "decoder" : undefined);
  const siblingsOf = (page: typeof pageInci) => (!page && inci ? inci.siblings : undefined);
  const firstDoubts = groundTruth ? listDoubtsFor(groundTruth.ingredients, originOf(pageInci), siblingsOf(pageInci), nameStatements) : [];
  const inciBlock = inciGroundTruthBlock(groundTruth, { thirdParty: isThirdPartyOrigin(originOf(pageInci)), doubts: firstDoubts });
  // Anchor the review identity to the resolved product so its name never drifts from
  // the ingredient list we actually used.
  const anchor = inci
    ? `\nThe product under review is exactly: "${inci.productName}". Use this exact identity as productName/brand in your output. Do NOT substitute a different size or variant, and do NOT review a different product than this one.`
    : "";

  const pageBlock = pageExcerpt
    ? `\n\nPRODUCT PAGE CONTENT (scraped from the URL the user provided - treat as the primary source of the product's claims):\n${pageExcerpt}`
    : "";

  // Collected once, before the prompts are built. Reports published as GRAPHICS (no alt text, no text layer) are invisible to the text scrape; a vision pass transcribes
  // them so they count as evidence. It used to run inside the retry loop, after the prompt was built, so the model never received what it read, and every retry
  // appended the same text again to the checks below. It also fills `labelRead` (Drug Facts, Rx), which the non-cosmetic check reads.
  evidenceBlock += await imageEvidenceBlock(q, labelRead);
  const [research, outside] = await researching;
  const notesBlock = researchBlock(research);
  const userPrompt = isURL(q)
    ? `Produce a full Clean Sheet Product Review for the product at this URL: ${q}${anchor}\nAlso search Nykaa, Amazon.in, Flipkart and the brand site for its price, claims, and ingredient list.${pageBlock}${evidenceBlock}${notesBlock}${inciBlock}`
    : `Produce a full Clean Sheet Product Review for this product: ${q}${anchor}\nSearch its official page and Nykaa, Amazon.in, Flipkart and quick-commerce listings for price, claims, and the ingredient list.${evidenceBlock}${notesBlock}${inciBlock}`;

  // Up to 3 attempts: the model occasionally returns malformed or truncated JSON.
  const prompts = [
    userPrompt,
    `${userPrompt}\n\nReturn ONLY the product-review JSON, starting directly with { and ending with }. No prose, no code fence, no trailing commas.`,
    `${userPrompt}\n\nYour previous output was not valid JSON. Return ONLY the complete, valid product-review JSON object.`,
  ];
  let parsed: Record<string, unknown> | null = null;
  let grounding: GroundingRecord | null = null; // the research behind the attempt kept below
  for (const p of prompts) {
    const primaryBlock = pageInci ? inciGroundTruthBlock({ productName: pageName ?? ingredientQuery, slug: "", ingredients: pageInci.ingredients, tags: [], source: pageInci.source, imageUrl: null, sourceQuote: pageInci.quote }, { thirdParty: isThirdPartyOrigin(pageInci.origin), doubts: listDoubtsFor(pageInci.ingredients, pageInci.origin, undefined, nameStatements) }) : "";
    let suffix = primaryBlock;
    let gen = await generateResilientWithMeta(PRODUCT_REVIEW_SYSTEM_PROMPT, `${p}${suffix}`);
    parsed = parseJSON(gen.text);
    grounding = mergeGrounding(research?.grounding, gen.groundingMetadata);
    if (parsed?.type === "out_of_scope") return { type: "out_of_scope" };
    // A retailer/name hint may omit a multiword brand. Once the reader identifies
    // it, make one lookup with that identity and reanalyse against the captured INCI.
    // It runs unless the first lookup already ended on the brand's own page: with the first word of a URL slug as the brand ("dynasty" for Beauty of Joseon's
    // /products/dynasty-cream) the brand's own page was refused as not the brand's, so a Decoder list (found by name, or by the search) won without ever meeting it.
    // Whatever list the first lookup took competes again here, with the right brand.
    const taken = pageInci ?? (inci ? decoderAsPage(inci, nameStatements) : null);
    let listChanged = false;
    // For a pasted address it also runs when the brand's first word matches: the name the first lookup searched with was worked out from the address, which says nothing about whether the
    // page is titled that way (Lakme's old address and the page's new title, "Peach Milk 2% Pro-Ceramide + Peptide Creme", share almost nothing), while the model's name comes from the page.
    // Without it the brand's own page failed the title check, and a Nykaa page for another product (the Ultra Light Gel) was taken for the Creme's list (2026-11-03).
    if (isValidProductReview(parsed) && taken?.origin !== "brand-page" && (isURL(q) || parsed.brand.toLowerCase() !== brandHint.toLowerCase())) {
      // The first lookup already searched and read Nykaa: this second one, for the corrected brand, is Decoder and the brand's pages only (no second render).
      const second = await withinMs(findBrandInci(`${parsed.brand} ${parsed.productName}`, parsed.brand, isURL(q) ? q : undefined, withKnownCandidates({ ...defaultBrandInciDeps, askModel: undefined, searchNykaa: undefined, readNykaa: undefined, searchRetailers: undefined, searchDatabases: undefined }, firstLookup.seen), taken ? [taken] : []), PEER_LOOKUP_MS); // the model was already asked for this product
      if (second && taken && second.source === taken.source) { // the first list won again: it stays the answer, with what lost recorded
        if (pageInci) pageInci = second; else inciAlternatives = second.alternatives ?? inciAlternatives;
      } else if (second) {
        pageInci = second;
        listChanged = true;
      }
    }
    // Last resort, once the reader has named the product and no primary source gave a list (not Decoder, not a page, not the corrected-brand lookup above): a list the
    // owner typed in from the product's own pack (src/data/inci/owner-supplied.ts). It is matched on the brand and the exact product name, and recorded as owner-supplied.
    if (isValidProductReview(parsed) && !inci && !pageInci) {
      const owned = opts.ownerList ?? findOwnerSupplied(parsed.brand, parsed.productName);
      if (owned) { pageInci = owned; listChanged = true; }
    }
    if (listChanged && pageInci && isValidProductReview(parsed)) {
      const block = inciGroundTruthBlock({ productName: parsed.productName, slug: "", ingredients: pageInci.ingredients, tags: [], source: pageInci.source, imageUrl: null, sourceQuote: pageInci.quote }, { thirdParty: isThirdPartyOrigin(pageInci.origin), doubts: listDoubtsFor(pageInci.ingredients, pageInci.origin, undefined, [...nameStatements, parsed.productName]) });
      suffix = block;
      gen = await generateResilientWithMeta(PRODUCT_REVIEW_SYSTEM_PROMPT, `${p}${suffix}`);
      parsed = parseJSON(gen.text);
      grounding = mergeGrounding(research?.grounding, gen.groundingMetadata);
      if (parsed?.type === "out_of_scope") return { type: "out_of_scope" };
    }
    // No grounding means the model wrote this without a web search. Ask again (same prompt), and take the new answer only if it is valid and grounded.
    for (let again = 0; again < GROUNDING_RETRIES && isValidProductReview(parsed) && grounding === null && Date.now() - startedAt < RETRY_STARTS_BEFORE_MS; again++) {
      const retry = await withinMs(generateResilientWithMeta(PRODUCT_REVIEW_SYSTEM_PROMPT, `${p}${suffix}`), RETRY_DEADLINE_MS - (Date.now() - startedAt));
      if (!retry) break; // it failed or ran out of time: keep the answer already in hand
      const next = parseJSON(retry.text);
      if (isValidProductReview(next) && retry.groundingMetadata !== null) { parsed = next; grounding = retry.groundingMetadata; }
    }
    if (isValidProductReview(parsed) && (!isFlagOn(ANALYSER_FLAGS.evidenceHarnessShadow) || validateProposal(parsed))) break;
  }
  if (!isValidProductReview(parsed)) return { type: "error" };
  if (isFlagOn(ANALYSER_FLAGS.evidenceHarnessShadow) && !validateProposal(parsed)) return { type: "error" };

  let review = parsed as ProductReview;
  // Model output may not supply a previously approved audit.
  delete review.evidenceAudit;
  delete review.outsideTests;
  if (outside?.tests.length) review.outsideTests = outside.tests;
  // The outside-tests search adds its sources, but on its own it does not make the analysis grounded.
  review.researchLog = researchLogFrom(grounding && mergeGrounding(grounding, outside?.grounding), new Date().toISOString());

  /* Collapse historical brand names to one canonical identity BEFORE the slug is
     computed, so a rebrand (Minimalist → Be Minimalist) can't store the same
     product twice under two names. */
  review.brand = canonicalizeBrand(review.brand);

  /* The brand's own catalogue identified the page the list came from, under a name of the brand's own (owner rule, 2026-11-12: take the brand's name). The product is
     called what the brand calls it, so its name and its list come from the same page. */
  if (pageInci?.identity === "brand-catalogue") review.productName = brandsOwnName(pageInci.pageTitles, review.brand) ?? review.productName;

  /* One name the source split in two ("Oryza Sativa (Rice) Water", "Extract") is joined when the product's own page prints it whole (src/lib/inci-split-names.ts). */
  let joinedNames: JoinedName[] = [];
  const printedList = pageInci ?? inci;
  if (printedList && pageInci?.origin !== "owner-supplied") {
    const pages = [...(isURL(q) ? [q] : []), ...firstLookup.seen, ...(pageInci?.alternatives ?? inciAlternatives ?? []).map((a) => a.source)];
    const settledNames = await joinSplitNames(printedList.ingredients, askShort, () => splitNameProof(pages, review.brand, review.productName));
    joinedNames = settledNames.joined;
    if (joinedNames.length) {
      if (pageInci) pageInci = { ...pageInci, ingredients: settledNames.ingredients };
      else if (inci) inci = { ...inci, ingredients: settledNames.ingredients };
      review.ingredientReads = joinReads(review.ingredientReads ?? [], joinedNames);
    }
  }

  /* A third-party list is not taken as stated where something says it may be another formula (src/lib/list-doubts.ts, 2026-12-01): an ingredient we would flag that
     other INKEE entries for the product do not list, or one the brand says the product is free of (in its name, or in a free-from claim on its own pages). Those are
     held back as "not confirmed": left out of the list the screens read below, and a free-from claim they seemed to break needs proof instead of reading false. */
  const finalList = pageInci?.ingredients ?? inci?.ingredients ?? [];
  const brandFreeFromClaims = (review.claimMap ?? []).filter((c) => isFreeFromClaim(c.text) && citesAcceptedSource(c.source, review.brand ?? "")).map((c) => c.text);
  const listDoubts = listDoubtsFor(finalList, originOf(pageInci), siblingsOf(pageInci), [...nameStatements, review.productName, ...brandFreeFromClaims]);
  if (listDoubts.length) review = withDoubtedClaimsSettled(review, listDoubts);

  /* Only the claims on the brand's own website are checked (owner rule, 2026-11-02). The prompt asks for that; this is the backstop for a label that cites only a
     retailer, a reseller or a reviewer. The counts go into the research log so a product whose brand page gave no claims reads "claims not examined", not "no claims". */
  review = withBrandWebsiteClaimsOnly(review).review;

  /* A nutraceutical or a drug is not a cosmetic: no review, nothing stored, nothing added to the registry or the ingredient directory. This runs first, before anything is
     written. A drug is named by what the product says: a prescription notice, a Drug Facts label, a drug-only maker; so here the product page and the label artwork are read
     too (a stored review keeps neither, so later checks read only its name, category and listing notes). */
  const notACosmetic = unratedResultOf(review, { pageText: `${capturedPageText}\n${evidenceBlock}`, labelText: labelRead.labelText });
  if (notACosmetic) return notACosmetic;

  /* The model may answer a search that names no product with one of its own making: the brand again as the product ("Cetaphil" by Cetaphil), or the brand and a kind of
     product ("Cetaphil Cleanser"), or, when the brand is unknown to us, a search that is only the brand it returned ("Brinton"). Such a result names no product, so it is not
     shown, saved or listed: the person is asked which product they mean (a link that did not establish its product is "unidentified", as before). A pasted ingredient list has
     no product by design and goes on to be shown unsaved, below. The ask is remembered for five minutes so the same search does not ask the model again. */
  if (isURL(q) || inci || !looksLikeInciList(q)) {
    const names = resultNamesNoProduct(review.productName, review.brand) ?? (isURL(q) || inci ? null : brandOnlyQuery(q, review.brand));
    if (names) {
      if (isURL(q)) return { type: "unidentified" };
      const ask = await needsProductResult(names, q);
      if (save) rememberUnsaved(q, ask);
      return ask;
    }
  }

  /* Guardrail 2 (corroboration): verify that each claim we might penalise the
     brand for is genuinely present in a source we actually read. A red-flag /
     drug-boundary claim whose subject never appears is treated as uncorroborated
     and is NOT hard-flagged - this stops an invented claim (e.g. a "silicone-free"
     the brand never made) from dropping a product a tier.
     Path parity (#4): a URL paste corroborates against the scraped page; a name
     query now corroborates against the product's marketplace listing, fetched the
     same way. So the SAME product no longer earns a different verdict depending on
     whether it was searched by name or by link. If the listing can't be fetched,
     the corpus is empty and the prior name-query behaviour (guardrail 1 only)
     applies. */
  const corroborationCorpus = isURL(q)
    ? `${pageExcerpt}\n${evidenceBlock}`
    : await marketplaceListingCorpus(review.brand, review.productName);
  markClaimCorroboration(review, corroborationCorpus);

  /* Canonical identity + de-dupe. If the product resolved on INCIDecoder, `slug`
     is already canonical. Otherwise it was slugified from the raw query TEXT,
     which (a) makes ugly URLs and (b) lets two differently-worded searches for the
     same product create two separate rows. Now that the model has returned a clean
     brand + product name, recompute a canonical slug and de-dupe against it before
     doing any more work - a second search for the same product now serves the
     existing review instead of creating a duplicate. */
  const canonicalSlug = inci?.slug ?? slugify(review.productName, review.brand);
  // De-dupe across every historical brand spelling (a rebrand must not create a
  // twin review) plus the INCIDecoder slug, so a re-search of a product already
  // stored under any of its names serves the existing review.
  const dedupeSlugs = new Set<string>([
    canonicalSlug,
    ...brandNameVariants(review.brand).map((b) => slugify(review.productName, b)),
  ]);
  // An admin re-analysis (`fresh`) skips both de-dupe passes: it is re-analysing a stored product on purpose, and the caller writes the result to that product's own row.
  // Served the stored row here, it got the old analysis back unchanged (Dot & Key's face wash, re-run from its Nykaa address, 2026-11-16).
  for (const candidate of opts.fresh ? [] : dedupeSlugs) {
    if (candidate === slug) continue;
    const existing = await getReusableStored(candidate);
    if (existing) return servedAsStored(existing);
  }

  /* The slug is built from the model's wording, which varies run to run ("… SPF 50
     PA++++ Ultra Light Fluid" vs "… Ultra Light Fluid SPF 50 PA++++"), so slug
     matching alone lets the same product through as a twin. Second pass: compare
     against every stored review of the same brand by order-insensitive name tokens,
     backed by the ingredient list when one name contains the other. */
  const incoming = {
    productName: review.productName,
    brand: review.brand,
    inci: pageInci?.ingredients ?? inci?.ingredients ?? review.inciIngredients ?? review.ingredientReads?.map((r) => r.name) ?? [],
  };
  if (!opts.fresh) try {
    const { data: sameBrand } = await createAdminClient()
      .from("product_reviews").select("product_slug, product_name, brand, result")
      .in("brand", brandNameVariants(review.brand));
    for (const row of sameBrand ?? []) {
      const rslug = String(row.product_slug);
      if (rslug === canonicalSlug || rslug === slug) continue;
      const rr = (row.result as ProductReviewResult | null);
      const rinci = rr && rr.type === "product-review"
        ? (rr.review.inciIngredients ?? rr.review.ingredientReads?.map((r) => r.name) ?? []) : [];
      if (isSameProduct(incoming, { productName: String(row.product_name), brand: String(row.brand), inci: rinci })) {
        const existing = await getReusableStored(rslug);
        if (existing) return servedAsStored(existing);
      }
    }
  } catch { /* de-dupe is best-effort; never block a review */ }

  // Image pulling: admin pin → live INCIDecoder photo → supplied product-page
  // metadata → strict retailer matches → Google CSE. Search candidates are checked
  // for liveness; page metadata remains a best-effort source.
  let imageUrl: string | null = null;
  let imageSource: ProductImageSource | null = null;
  let imageConfidence: number | null = null;
  let imageLocked = false;

  // #4 — Honour an admin-pinned image first: a fresh re-review (e.g. after a
  // RUBRIC_REV bump) must not clobber a human-corrected photo. Checked against
  // both the canonical slug and the incoming slug the row may still live under.
  const pinned = (await getPinnedImage(canonicalSlug)) ?? (canonicalSlug !== slug ? await getPinnedImage(slug) : null);
  if (pinned) { imageUrl = pinned; imageSource = "manual"; imageLocked = true; }

  if (!imageUrl && inci?.imageUrl && (await isLiveImage(inci.imageUrl))) { imageUrl = inci.imageUrl; imageSource = "inci"; }
  if (!imageUrl) {
    const pick = await findProductReviewImage(review.brand, review.productName, isURL(q) ? q : undefined);
    if (pick) { imageUrl = pick.url; imageSource = pick.source; imageConfidence = pick.confidence; }
  }
  review.imageUrl = imageUrl;
  review.imageSource = imageSource ?? undefined;
  review.imageConfidence = imageConfidence;
  review.imageLocked = imageLocked;
  review.productPageUrl = isURL(q) ? q : undefined;
  review.methodologyVersion = REVIEW_METHODOLOGY_VERSION;
  review.reviewedAt = new Date().toISOString();
  review.productSlug = canonicalSlug;
  // Publish ingredients only from Decoder, the matched brand product page, a Nykaa page, or (last resort) another retailer's product page.
  // The exact captured quotation below anchors the ingredient-dependent tags.
  if (pageInci) {
    review.inciIngredients = withoutDoubted(pageInci.ingredients, listDoubts);
    review.inciSourceUrl = pageInci.source;
  } else if (inci) {
    review.inciIngredients = withoutDoubted(inci.ingredients, listDoubts);
    review.inciSourceUrl = inci.source;
  } else {
    // A model-reported list is not primary-source ingredient data. Keep the
    // source missing rather than displaying an invented or unattributed INCI.
    review.inciIngredients = [];
    review.ingredientReads = [];
    review.inciSourceUrl = undefined;
    review.inciEvidence = undefined;
  }

  /* Evidence envelope: record where the list came from and the source text it was
     read from. Both INCIDecoder and the deterministic brand-page extractor retain
     source quotes. Tags and source-backed checks read this envelope. */
  if (review.inciIngredients?.length) {
    review.inciEvidence = pageInci
      ? makeInciEvidence(pageInci.source, pageInci.quote, review.reviewedAt ?? new Date().toISOString(), pageInci.pageTitles?.[0] ?? pageName ?? undefined, false, { trust: pageInci.trust, origin: pageInci.origin, alternatives: pageInci.alternatives, identity: pageInci.identity })
      : makeInciEvidence(inci?.source, inci?.sourceQuote, review.reviewedAt ?? new Date().toISOString(), inci?.productName, inci?.sourceQuoteTruncated === true, { origin: "decoder", alternatives: inciAlternatives });
    if (joinedNames.length && review.inciEvidence) review.inciEvidence = { ...review.inciEvidence, joinedNames };
    if (listDoubts.length && review.inciEvidence) review.inciEvidence = { ...review.inciEvidence, unconfirmed: listDoubts };
    // The model's per-ingredient notes follow the list: a held-back ingredient gets no row of its own.
    if (listDoubts.length && review.ingredientReads?.length) review.ingredientReads = review.ingredientReads.filter((r) => withoutDoubted([r.name], listDoubts).length > 0);
  }

  review = withPlainLine(review);
  review = reconcileMissingIngredients(review);

  // A scan of a bare INCI list (no URL, no product name) has no confirmed product
  // identity, so its review is returned to the user but kept OUT of the public
  // directory - neither the /brands repository grid nor the verified library.
  // Saving needs both: an input that names a product (a URL whose page or address does, or
  // text that is not a pasted list) AND a result the model could name. A result titled with
  // a placeholder ("Not Identified Product") identifies nothing, whatever was typed.
  const productIdentified = !identityPlaceholder(review.productName) && !identityPlaceholder(review.brand) &&
    (isURL(q) ? (!identityPlaceholder(pageName) || hasDescriptiveProductPath(q)) : !!inci || !looksLikeInciList(q));

  // Page checks are generated from a user-supplied product URL only. They remain
  // separate from score, rubric, and the three-dot outcome.
  if (isURL(q) && capturedPageText && titleIdentifiesProduct(capturedPageTitle, review.brand, review.productName)) {
    const ingredients = review.inciIngredients ?? [];
    const evidence = evidenceForReview(review);
    review.productPageChecks = buildProductPageChecks({
      pageText: capturedPageText,
      pageTitle: capturedPageTitle,
      productCategory: review.category,
      sourceUrl: q,
      capturedAt: capturedPageAt,
      completeCapture: completePageCapture,
      ingredients,
      reliableIngredientList: ingredients.length >= 3 && !review.inciEvidence?.quoteTruncated && isAnchored(evidence) && evidence.captureTrust >= 3,
    });
  }

  // Auto-grow the ingredient directory: any ingredient of this product that is
  // not already in the directory is added, so /ingredients always holds every
  // ingredient of every scanned product. Enrichment runs as a background job.
  if (review.inciIngredients?.length) {
    try { await addDiscoveredNames(review.inciIngredients); } catch { /* never block a review */ }
  }

  // Code owns the arithmetic: overwrite the model's `total`/`label` with the code
  // sum of the (clamped, evidence-ceilinged) sections before the review is graded
  // or stored, so an inflated total or an unbacked claimEvidence number can never
  // reach the approval bar. Runs after markClaimCorroboration so the ceiling
  // ignores claims the corroboration guardrail rejected.
  review.scores = reconcileReviewScores(review).scores;

  if (isFlagOn(ANALYSER_FLAGS.evidenceHarnessShadow)) {
    const capturedAt = review.reviewedAt!;
    const captures: Capture[] = [];
    if (inci?.sourceQuote) captures.push({
      id: "inci", url: inci.source, text: inci.sourceQuote, retrievedAt: capturedAt,
      // Full identity and ordered list validation occurs inside the harness.
      identity: "matched",
      formula: { kind: "incidecoder", url: inci.source,
        titles: inci.pageTitle ? [inci.pageTitle] : [], brandNames: inci.pageBrand ? [inci.pageBrand] : [],
        brandRule: "equal", ingredients: inci.ingredients, quote: inci.sourceQuote,
        quoteComplete: !inci.sourceQuoteTruncated },
    });
    if (isURL(q) && pageExcerpt) captures.push({ id: "product-page", url: q,
      text: pageExcerpt, retrievedAt: capturedAt, identity: "unresolved" });
    // No freshness default: this is a policy decision, not a model guess.
    const rawAge = process.env.ANALYSER_CAPTURE_MAX_AGE_MS;
    const decision = evaluateEvidence({ review, captures, now: capturedAt,
      ...(rawAge ? { maxCaptureAgeMs: Number(rawAge) } : {}) });
    review.evidenceAudit = { decision, captures };
  }

  const verdict = deriveVerdict(review);

  // A URL that did not establish a product fails closed. A pasted ingredient list has no product
  // by design: it falls through to be returned and cached in-process below, never saved.
  if (isURL(q) && !productIdentified) return { type: "unidentified" };

  // Approved products join the registry (shown as tiles on /review and /brands).
  if (save && verdict.status === "approved" && productIdentified) {
    await upsertVerifiedProduct({
      slug: slugify(review.productName, review.brand),
      productName: review.productName,
      brand: review.brand,
      score: review.scores.total,
      scoreLabel: review.scores.label,
      integrityScore: null,
      imageUrl: review.imageUrl ?? null,
      summary: review.verdict?.cleanSheetTakeaway || review.priceInsight || "",
      usageGuidance: null,
      verifiedAt: review.reviewedAt || new Date().toISOString(),
      methodologyVersion: REVIEW_METHODOLOGY_VERSION,
    });
  }

  const result: ProductReviewResult = { type: "product-review", review, verdict };
  await opts.gate?.finish();
  // Persist to the repository (which feeds the /brands directory grid) only for an
  // identified product. An unidentified INCI-only scan is remembered in-process, apart
  // from the saved reviews and under the text that was pasted, so a repeat paste is
  // instant but it never reaches the directory DB or any product's page.
  if (!save) return result;
  if (productIdentified) {
    await store(canonicalSlug, result);
    // The pages that show analyses are ISR-cached for 5 minutes; refresh them now so a fresh analysis shows up
    // on the home page, the product list, its filters and counter, the brand and ingredient pages, and the sitemap
    // on the very next visit instead of after the window (see site-refresh.ts). Best-effort, never blocks.
    refreshAfterNewAnalysis(canonicalSlug);
  } else {
    rememberUnsaved(q, result);
  }
  return result;
}
