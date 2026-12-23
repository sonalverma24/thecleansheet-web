import type { ProductReview } from "./product-review-types";

/** The product line (`verdict.cleanSheetTakeaway`) says what a product is and, when the
 *  marketing goes further than the facts, what is really true (owner decision, 2026-12-23).
 *  These words praise, judge or sell instead of stating a fact, so they never belong in it. */
export const LOADED_WORDS: readonly string[] = [
  "honest", "honestly", "transparent", "transparently", "transparency", "robust", "evidence-backed", "clinically-backed",
  "clinically backed", "well-engineered", "well-formulated", "well formulated", "thoughtfully", "delivers", "exemplary",
  "excellent", "impressive", "reliable", "credible", "genuine", "genuinely", "solid", "solidly", "high-performing",
  "high-performance", "powerful", "potent", "promising", "luxurious", "gold-standard", "standout", "stands out",
  "straightforward", "sophisticated", "innovative", "proven", "misleading", "overhyped", "aspirational", "undermined",
  "warrant", "warrants", "caution", "formulation",
];

export const MAX_LINE_WORDS = 40;

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The loaded words in a line. The product's own names are set aside first: "Proven Honest
 *  Derma" is a brand, not praise. */
export function loadedWordsIn(line: string, names: readonly (string | undefined)[] = []): string[] {
  let text = line;
  for (const name of names) if (name?.trim()) text = text.replace(new RegExp(escape(name.trim()), "gi"), " ");
  return LOADED_WORDS.filter((w) => new RegExp(`(?<![\\w-])${escape(w)}(?![\\w-])`, "i").test(text));
}

/** What the product is and what is in it, from the analysis's own fields. */
export function factualLine(review: ProductReview): string {
  const type = review.category?.trim().toLowerCase() || "product";
  const actives = [...new Set((review.keyActivesRead ?? []).map((a) => a.name?.trim()).filter((n): n is string => !!n))].slice(0, 3);
  const what = `${/^[aeiou]/.test(type) ? "An" : "A"} ${type}`;
  if (!actives.length) return `${what}.`;
  const list = actives.length === 1 ? actives[0] : `${actives.slice(0, -1).join(", ")} and ${actives[actives.length - 1]}`;
  return `${what} with ${list}.`;
}

/** Keeps the model's line when it follows the rule, and falls back to the facts when it praises,
 *  judges or runs long. Run it on a new analysis only: it never touches a stored one. */
export function withPlainLine(review: ProductReview): ProductReview {
  const line = review.verdict?.cleanSheetTakeaway?.trim();
  if (!line) return review;
  const tooLong = line.split(/\s+/).length > MAX_LINE_WORDS;
  if (!tooLong && !loadedWordsIn(line, [review.productName, review.brand]).length) return review;
  return { ...review, verdict: { ...review.verdict, cleanSheetTakeaway: factualLine(review) } };
}
