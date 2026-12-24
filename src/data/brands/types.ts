import type { ProductPageCheck } from "@/lib/web-shopper-checks";

export type ScorePillar = {
  name: string;
  score: number;
  max: number;
  note: string;
  evidenceGrade?: "A" | "B" | "C" | "D" | "F"; // Pillar 4 (Test Result Transparency) only
};

export type IngredientEntry = {
  name: string;
  note: string;
  flag: "ok" | "warn" | "info";
};

export type KeyActive = {
  name: string;
  function: string;
  concentrationConfidence?: "High" | "Medium" | "Low";
};

export type ClaimsCheckItem = {
  claim: string;
  evidenceStatus: "Evidence visible" | "Mentioned only" | "Ingredient-level only" | "Missing" | "Brand claim — TCS evidence not reviewed";
  /** Set when the evidence for this claim was read (test-evidence.ts): the stock "not reviewed" line is not put over it. */
  settled?: boolean;
  /** Shown beside a supported claim that rests on the brand saying it was tested in vivo: it counts as supported, and the report is still needed (owner decision, 2026-12-24). */
  flag?: "Report needed";
  decision: "Publicly supported" | "Ingredient-supported" | "Needs proof" | "Not publicly supported";
  note: string;
  sourceUrl?: string;
};

export type PregnancyIngredientFlag = {
  ingredient: string;
  restriction: string;
  source: string;
  confidence: "high" | "medium";
};

export type PregnancyScreen = {
  status: "screened" | "not-screened";
  exposure: "leave-on" | "rinse-off" | "unknown";
  sourceUrl?: string;
  flags: PregnancyIngredientFlag[];
  unknownIngredients: string[];
  reason?: string;
};

export type VeganScreen = {
  status: "screened" | "conflict" | "unknown";
  /** Ingredients our reference states are animal-derived with no other route, at high confidence and with a source. The only ones drawn as a cross. */
  animalIngredients: string[];
  /** Ingredients that may be animal-derived but whose route the reference leaves open (or does not settle): never drawn as a chip, listed under Gaps. */
  originToConfirm: string[];
  unknownIngredients: string[];
  sources: { ingredient: string; source: string }[];
};

export type GlobalScreen = {
  eu_1223_2009: string;
  india_cr_2020: string;
  health_canada_hotlist: string;
  canada_nhpid: string;
  tga_australia: string;
  us_fda_21cfr: string;
  korea_mfds: string;
  aicis_australia: string;
  echa_svhc: string;
  iarc: string;
};

export type InciCompleteness = {
  status: "Full INCI on brand PDP" | "Full INCI in reference database" | "Marketplace only" | "List read, source quote not captured" | "Partial" | "Missing";
  flags: string[];
};

export type ProductScorecard = {
  productName: string;
  slug: string;
  brand: string;
  brandSlug: string;
  priceRange: string;
  productType: "leave-on" | "rinse-off" | "treatment" | "sunscreen" | "toner" | "baby" | "eye-area" | "hair";
  concern: string;
  summary: string;
  score: number;
  /** Claim evidence as a percentage (0 to 100). Set only for a review whose standing comes from the four
      pillars; the hero's evidence line reads it in place of `score`, which no longer decides the standing. */
  claimEvidencePct?: number;
  scoreLabel: "Excellent" | "Good" | "Fair" | "Concern"; // legacy - keep for backward compat
  publicDecisionLabel?: string; // new 5-pillar framework label
  targetUser?: string;
  image: string;
  pillars: ScorePillar[];
  keyActives: KeyActive[];
  ingredients: IngredientEntry[];
  globalScreen?: GlobalScreen;
  inciCompleteness?: InciCompleteness;
  /** Ingredients the source lists that we hold back as not confirmed (src/lib/list-doubts.ts): not in `ingredients`, named apart on the page. */
  unconfirmedIngredients?: { name: string; detail: string }[];
  /** Source-backed screen of the disclosed INCI, never a product safety assurance. */
  pregnancyScreen?: PregnancyScreen;
  veganScreen?: VeganScreen;
  /** Claim keys (see `claimKey`) that this analysis's own text says are contradicted, e.g. "fragrance free". The page never shows one of these as a tick:
      a page must not tick what its own words dispute. Set by the review adapter; see `src/lib/disputed-ticks.ts`. */
  disputedTicks?: string[];
  claimsCheck?: ClaimsCheckItem[];
  missingProof?: string[];
  cleanSheetNote?: string;
  pass_badges: string[];
  warn_badges: string[];
  info_badges: string[];
  indiaContext: string;
  analyzedAt: string;
  // Extended optional fields
  category?: string;
  subCategory?: string;
  price?: number;
  sizeValue?: number;
  sizeUnit?: string;
  pricePerUnit?: number;
  skinTypeTags?: string[];
  concernTags?: string[];
  suitabilityTags?: string[];
  cautionTags?: string[];
  fragranceStatus?: "free" | "synthetic" | "essential-oil" | "both" | "unknown";
  alcoholStatus?: "free" | "contains-drying" | "contains-fatty-only" | "unknown";
  certificationStatus?: "tcs-certified" | "under-review" | "not-certified";
  claimsMade?: string[];
  claimsVerified?: string[];
  claimsNotVerified?: string[];
  availabilitySources?: string[];
  retailerLinks?: { name: string; url: string }[];
  /** Product entered the catalogue via the live review repository (no static
      detail page — tiles link to the stored review; shows a NEW badge for 30 days). */
  freshReview?: boolean;
  /** True verdict tier for repository products (claim-gated, not score-only).
      "not-assessed" = a licensed drug, exempt from the cosmetic standard. */
  reviewTier?: "approved" | "mostly-clean" | "can-do-better" | "not-recommended" | "not-assessed";
  /** Claim-level regulatory screen (ASCI / India drug-cosmetic boundary) for
      live-reviewed products — rendered as its own section in the product view. */
  regulatoryFlags?: { claim: string; note: string }[];
  /** Independent shopper observations from captured product-page text. */
  productPageChecks?: ProductPageCheck[];
  /** NEW tile badge — only the latest few repository arrivals carry it. */
  newArrival?: boolean;
  /** Pills page only (flag ANALYSER_PILLS_PAGE), for a listing card of a stored review: the pill its page shows, and the At a glance ticks in the
      page's own order. Both come from the same decision as the page (src/lib/listing-pill.ts), so a card and its page cannot disagree. Absent when
      the flag is off and for a product with no stored review (the static catalogue): the card then shows the standing as before. */
  pill?: { key: string; marker: "green" | "yellow" | "red" | null };
  /** `text` is what the chip prints when it differs from the check's name, and `caution` draws the triangle, both as on the product page (pills-page.ts, Highlight). */
  glance?: { label: string; text?: string; state: "yes" | "no" | "unknown"; caution?: boolean }[];
  /** Licensed-drug products (reviewTier "not-assessed"): the drug active(s) that
      make it a medicine, used to explain why it is not scored as a cosmetic. */
  drugActives?: string[];
};

export type Brand = {
  name: string;
  slug: string;
  logo: string;
  tagline: string;
  description: string;
  founded: string;
  headquarters: string;
  website: string;
  instagramHandle: string;
  nykaaUrl: string;
  avgScore: number;
  verdict: string;
  products: ProductScorecard[];
};

export type BrandSummary = Pick<
  Brand,
  "name" | "slug" | "logo" | "tagline" | "avgScore" | "verdict" | "founded" | "headquarters"
> & { productCount: number };
