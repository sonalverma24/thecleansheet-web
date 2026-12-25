/* Shared pieces of the "search a product, get its review" flow that used to live
   on the /review page. The search boxes (home hero, /brands, the no-results card)
   run the review in place and then open the product's permanent /analysis/[slug]
   page; there is no middle page. */

/** Query flag that auto-runs a review on arrival, e.g. after the sign-in round trip. */
export const REVIEW_RUN_PARAM = "analyse";
/** The name this parameter had before the rename; links already in the wild still work. */
export const LEGACY_REVIEW_RUN_PARAM = "review";

export const REVIEW_GATE_TITLE = "Sign in to analyse a product";
export const REVIEW_GATE_SUBTITLE = "Create a free account to run a Clean Sheet analysis on any product.";

export const REVIEW_STEPS = [
  "Pulling the real ingredient list",
  "Mapping price across Nykaa, Amazon, Flipkart",
  "Extracting every marketing claim",
  "Grading each claim on the 1–7 evidence ladder",
  "Checking ASCI + India drug-boundary rules",
  "Reading the formula logic",
  "Writing your verdict",
];

import { DAILY_NEW_ANALYSES } from "@/lib/analysis-cap";
import type { UnratedKind } from "@/lib/unrated-kind";

export type ReviewRunError = "scope" | "busy" | "fail" | "unidentified";

export type ReviewRunOutcome =
  | { kind: "done"; slug: string }
  | { kind: "disambig"; query: string; options: { name: string }[] }
  /** A nutraceutical or a prescription drug: there is no review, so the UI shows a popup instead of opening a page. */
  | { kind: "unrated"; unrated: UnratedKind; productName: string; brand: string }
  /** A brand alone, or a kind of product: we ask which product, and offer the brand's analysed products when we hold any. Nothing was analysed. */
  | { kind: "needs-product"; query: string; brand: string | null; suggestions: { name: string; slug: string }[]; canAnalyse?: true }
  /** Today's new analyses are used up. Nothing was analysed. */
  | { kind: "daily-limit" }
  | { kind: "auth" }
  | { kind: "error"; error: ReviewRunError };

/** Turn the /api/review response into the one thing the UI should do next. */
export function interpretReviewResponse(status: number, data: unknown, query: string): ReviewRunOutcome {
  if (status === 401) return { kind: "auth" };
  const d = (data ?? {}) as {
    error?: string;
    type?: string;
    kind?: string;
    productName?: string;
    brand?: string;
    query?: string;
    options?: { name: string }[];
    suggestions?: { name?: unknown; slug?: unknown }[];
    canAnalyse?: unknown;
    review?: { productSlug?: string };
  };
  if (d.type === "daily-limit") return { kind: "daily-limit" };
  if (status === 503 || d.error === "busy") return { kind: "error", error: "busy" };
  if (d.type === "product-review" && d.review?.productSlug) return { kind: "done", slug: d.review.productSlug };
  if (d.type === "disambiguation" && Array.isArray(d.options) && d.options.length) {
    return { kind: "disambig", query: d.query ?? query, options: d.options };
  }
  if (d.type === "needs-product") {
    const suggestions = (Array.isArray(d.suggestions) ? d.suggestions : []).flatMap((x) => (typeof x?.name === "string" && typeof x?.slug === "string" && x.name && x.slug ? [{ name: x.name, slug: x.slug }] : []));
    return { kind: "needs-product", query: d.query ?? query, brand: typeof d.brand === "string" && d.brand ? d.brand : null, suggestions, ...(d.canAnalyse === true && suggestions.length ? { canAnalyse: true as const } : {}) };
  }
  if (d.type === "unrated" && (d.kind === "nutraceutical" || d.kind === "prescription-drug" || d.kind === "drug" || d.kind === "tool") && d.productName) {
    return { kind: "unrated", unrated: d.kind, productName: d.productName, brand: d.brand ?? "" };
  }
  if (d.type === "out_of_scope") return { kind: "error", error: "scope" };
  if (d.type === "unidentified") return { kind: "error", error: "unidentified" };
  return { kind: "error", error: "fail" };
}

export const DAILY_LIMIT_COPY = {
  title: `You've used today's ${DAILY_NEW_ANALYSES} new analyses`,
  body: "You can run more after midnight, India time. Products we've already analysed are always open and don't count.",
  browse: "Browse analysed products",
  more: "Need more today? Tell us",
  thanks: "Thanks, we've noted that you'd like more.",
} as const;

export const REVIEW_ERROR_MESSAGE: Record<ReviewRunError, string> = {
  busy: "The engine is at capacity. Please try again in a minute.",
  scope: "That doesn't look like a beauty or personal-care product.",
  unidentified: "I couldn't identify the product from this URL, so I haven't saved it. Try the direct product page link or enter the product name.",
  fail: "Couldn't complete the analysis. Please try again, or paste the product page link for a more reliable read.",
};
