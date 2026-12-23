/* ────────────────────────────────────────────────────────────────
   Which claims are "Ingredient-supported" (owner decision, 2026-12-23). Pure.

   "Light & Matte" on a sunscreen with silica and tapioca starch read "Needs proof" beside a note that said "Formulated with silica, tapioca starch...".
   An everyday claim whose ingredients are on the verified list now says so, with the missing test named: it is not proven, and it is not a claim with
   nothing behind it. A claim gets here only after claimVerdict found no test, no contradiction and nothing the list settles by itself.

   The code checks that the ingredients the analysis names are on the list. That those ingredients can do what the claim says is the analysis's reading.
──────────────────────────────────────────────────────────────── */

import type { ClaimAnalysis, ProductReview } from "@/lib/product-review-types";
import { conceptMentions, inciContainsConcept, norm, resolveConcept, resolveConcepts } from "@/lib/ingredient-intel";
import { ambitionOf, formulaIsSound, isHedgedClaim } from "@/lib/analyser-x/ladder";

/** Kinds of claim no ingredient settles: who it is safe for, what it leaves out, a study, a time, a feel-good line. */
const OTHER_PROOF = new Set(["safety", "free-from", "clinical", "time-bound", "emotional"]);

/** Wording that needs a test, a certificate or a source even when it is hedged: medical words, suitability, ranking, sun and water resistance, how deep it goes.
    "No white cast" is here because the filters named beside it are what causes one; "lightens skin" because it is a fairness claim. */
const ALWAYS_NEEDS_TEST = /\b(?:treat(?:s|ing|ment)?|heal(?:s|ing)?|cur(?:e|es|ing)|anti[- ]?(?:inflammatory|bacterial|microbial|fungal|septic)|eczema|psoriasis|rosacea|hypo[- ]?allergenic|sensitive|(?:all|any|every) (?:skin|hair) (?:types?|tones?)|pregnan\w*|bab(?:y|ies)|clinical\w*|test(?:ed|s)|proven|certified|award\w*|best|no\.? ?1|dermatolog\w*|doctor\w*|sun|uv[ab]?|spf|pa\+|(?:sun)?tan|blue light|(?:water|sweat|transfer|smudge)[- ]?(?:resistant|resistance|proof)|penetrat\w*|deep(?:er)? layers?|detox\w*|collagen|elastin|cell(?:ular)? (?:turnover|renewal)|regenerat\w*|growth|hair loss|regrow\w*|microbiome|ph|white cast|(?:skin )?(?:whiten|lighten)\w*|fair(?:er|ness)|b'?o?tox|inflammat\w*|molecular|darkening|stab(?:le|ility|ili[sz]ed)|strength|concentration|than|types of|fair trade|organic|handcrafted|beginners?|technology)\b|#\s*1\b/i;
/** A figure or a duration is a measurement: "100H hydration", "20%", "in 5 minutes", "long-lasting", "instantly". */
const MEASURED = /\d+(?:\.\d+)?\s*(?:%|x\b|h\b|hrs?\b|hours?\b|mins?\b|minutes?\b|days?\b|weeks?\b)|\b(?:long[- ]?(?:lasting|term|wear\w*)|all[- ]day|instant(?:ly)?|immediate(?:ly)?)\b/i;
/** A promised change that ambitionOf's own list does not catch in this form. Hedged wording ("helps repair") is let through, as ambitionOf's is. */
const STRONG_RESULT = /\b(?:repair\w*|reduc\w*|fad(?:e|es|ing)|prevent\w*|strengthen\w*|strong(?:er)?|revers\w*|eliminat\w*|fight\w*|breakouts?|blemish\w*|spots?|dark (?:circles?|under)|redness|ag(?:e|ing|eing)|(?:protect|defen[ds])\w*[^.;]{0,40}(?:against|from)|grey\w*|gray\w*)\b/i;

/** A promise that the product does no harm ("no dryness", "without irritation") is about the finished formula: retinol was named as the reason for "No dryness". */
const NO_SIDE_EFFECT = /\b(?:no|non|zero|minimal|without|never|not|doesn't|don't)\b[^.;,]{0,30}\b(?:irritat\w*|dry(?:ness|ing)?|purg\w*|strip\w*|sting\w*|burn\w*|tight\w*)\b/i;
/** The verb of a strong result. "Reduces" states it; "helps reduce" is hedged, but only when the hedge comes first ("Reduces dark spots & supports even tone" is not). */
const STRONG_VERB = /\b(?:repair|reduc|fad|prevent|strengthen|revers|eliminat|fight|treat|clear|control|minimi[sz]|tighten|correct|protect(?=\w*\b[^.;]{0,40}\b(?:against|from)\b)|defend)(?:e?s|e|ing)?\b/gi;
const hedgedThroughout = (text: string): boolean =>
  isHedgedClaim(text) && [...text.matchAll(STRONG_VERB)].every((m) => !/[^s]s$/i.test(m[0]) && isHedgedClaim(text.slice(0, m.index)));

/** The analysis's own reason names an ingredient but doubts it: it is not on the list, sits too low, washes off, or does not do what is claimed. */
const DOUBTED = /\b(?:not|n't|never|isn't|doesn't)\s+(?:\w+\s+){0,2}(?:present|found|listed|list|show|appear|contain|include|disclosed in|in the (?:inci|list|formula))\b|\b(?:absent|missing|unverified|contradict\w*|implausible|unlikely|questionable|misleading|overstat\w*|exaggerat\w*|overreach\w*|less (?:established|directly|likely)|lower (?:in|down)|low (?:in|on) the|low(?:er)? concentrations?|likely low|if present|(?:below|under) (?:the )?1(?=\s*%)|(?:after|below) (?:the )?(?:preservative|phenoxyethanol)|inferred to be low|limit(?:s|ed) (?:\w+ ){0,3}(?:contact|time|retention|efficacy|deposition)|rinse[- ]?off)\b/i;

/** On the list, but never the reason a claim holds. */
const NOT_A_REASON = /^(?:aqua|water|eau|purified water|parfum|perfume|fragrance|aroma|phenoxyethanol|ethylhexylglycerin|(?:di|tetra)sodium edta|sodium (?:benzoate|hydroxide|chloride)|potassium sorbate|citric acid|(?:methyl|ethyl|propyl|butyl)paraben|triethanolamine|cyclotetrasiloxane)$/;

/** How the product feels, looks on, or goes on: the formula's make-up is most of the answer, so the line says "Supported by". */
const FEEL = /\b(?:light(?:weight)?|matte|mattif\w*|textures?|greas\w*|sticky|stickiness|oily|breathable|absorb\w*|finish|rich|creamy|silky|velvety|blend\w*|spread\w*|glide\w*|melts?)\b/i;

export const NO_TEST_FOUND = "No test on the finished product was found.";

/** The ingredients the text names that are on the list, as the list or the text calls them, first named first, three at most. */
export function namedOnList(text: string, ingredients: string[]): string[] {
  const { hay, mentions } = conceptMentions(text);
  const found: { name: string; at: number; end: number }[] = [];
  for (const entry of ingredients) {
    const name = entry.replace(/\s*[([].*$/, "").replace(/\s+/g, " ").trim();
    const n = norm(name);
    if (n.length < 4 || NOT_A_REASON.test(n)) continue;
    const at = hay.indexOf(` ${n} `);
    if (at >= 0) found.push({ name, at: at + 1, end: at + 1 + n.length });
  }
  // A family or a common name ("Silicones", "Vitamin C") only when no member of it was named by its own name.
  const covered = new Set(found.map((f) => resolveConcept(f.name)?.id));
  for (const m of mentions) if (!covered.has(m.concept.id) && !NOT_A_REASON.test(norm(m.concept.name)) && inciContainsConcept(ingredients, m.concept)) found.push({ name: m.concept.name, at: m.at, end: m.end });
  // The longest name at a place wins ("Zinc PCA", not "Zinc"); one ingredient is named once.
  found.sort((a, b) => a.at - b.at || b.end - a.end);
  const out: string[] = [];
  let end = -1;
  for (const f of found) {
    if (f.at < end) continue;
    end = f.end;
    if (!out.some((x) => norm(x) === norm(f.name))) out.push(f.name);
  }
  return out.slice(0, 3);
}

/** A list printed in all capitals or all small letters reads as names: "ZINC PCA" and "zinc pca" are "Zinc PCA". */
const tidy = (name: string): string =>
  (name.length > 4 && (name === name.toUpperCase() || name === name.toLowerCase()) ? name.toLowerCase().replace(/(^|[\s/-])[a-z]/g, (m) => m.toUpperCase()) : name).replace(/\b(?:Pca|Np|Ap|Eop)\b/g, (m) => m.toUpperCase());
/** "Peptides have", "Niacinamide has". */
const isPlural = (names: string[]): boolean => names.length > 1 || /(?:ides|ones|enzymes|oils|extracts|acids|butters)$/i.test(names[0]);
const joinAnd = (xs: string[]): string => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Whether the wording is one ingredients can stand behind. "Helps with ..." may name a stronger result when the formula is sound (owner decision, 2026-11-04). */
export function everydayClaim(c: ClaimAnalysis, review: ProductReview): boolean {
  if (OTHER_PROOF.has(c.primaryType) || c.absoluteLanguage || c.asciConcern || c.drugBoundaryRisk) return false;
  if (ALWAYS_NEEDS_TEST.test(c.text) || MEASURED.test(c.text) || NO_SIDE_EFFECT.test(c.text)) return false;
  const ambition = ambitionOf(c.text, c.primaryType);
  if (ambition === "clinical") return false;
  if (ambition === "performance" || STRONG_RESULT.test(c.text)) return hedgedThroughout(c.text) && formulaIsSound(review.scores?.formulaLogic ?? null, review.formulaLogic?.claimOverreach === true);
  return c.riskLevel === "low" || c.riskLevel === "medium";
}

/** The line an ingredient-supported claim shows, or null when the claim is not one. `ingredients` must be the verified, complete list. */
export function ingredientSupport(c: ClaimAnalysis, review: ProductReview, ingredients: string[]): string | null {
  // Level 2 is ingredient research, level 3 a disclosed strength (claims-context.ts); 1 is nothing found, and 4 and up is a test, judged by claimVerdict.
  if (c.evidenceLevel < 2 || c.evidenceLevel > 3 || !everydayClaim(c, review) || DOUBTED.test(c.evidenceNote ?? "")) return null;
  // Every ingredient the claim itself names has to be there.
  if (resolveConcepts(c.text).some((k) => !inciContainsConcept(ingredients, k))) return null;
  const names = namedOnList(c.evidenceNote ?? "", ingredients).map(tidy);
  if (!names.length) return null;
  return FEEL.test(c.text)
    ? `Supported by ${joinAnd(names)}. ${NO_TEST_FOUND}`
    : `${joinAnd(names)} ${isPlural(names) ? "have" : "has"} ingredient-level support. ${NO_TEST_FOUND}`;
}
