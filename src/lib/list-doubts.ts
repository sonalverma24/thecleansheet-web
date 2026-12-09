/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Doubts about a third-party ingredient list
   A list read from INKEE Decoder, Nykaa, another retailer or an ingredient
   database can be another formula: an older one, another country's, or a
   user's mistake. INKEE keeps several user-made entries for one product side
   by side, and none says which one is on sale in India.

   Simple Hydrating Light Moisturizer (2026-12-01): a 2020 INKEE entry listed
   Methylparaben, Propylparaben and Bronopol. Three other entries for the same
   product list none of them, and the brand says "no parabens". The page used
   the 2020 entry, flagged the parabens and called the brand's claim false.

   An ingredient we would flag is held back ("not confirmed") when:
   - another entry for the same product does not list it, or
   - the brand says the product is free of it: in the product's name
     ("Oxybenzone & OMC Free") or in a free-from claim on its own pages.
   A held ingredient is left out of the list the screens read, so it raises no
   flag, and a free-from claim it would have contradicted needs proof instead
   of reading "not publicly supported". The brand's own page, or a list the
   owner typed from the pack, is never doubted this way.
──────────────────────────────────────────────────────────────── */

import { HORMONE_DISRUPTORS_RED, MARINE_HARM_RED } from "@/lib/analyser-x/kb";

export interface ListDoubt {
  /** The ingredient as the list names it. */
  ingredient: string;
  reason: "entries-disagree" | "brand-says-free";
  /** One plain sentence for the page. */
  detail: string;
}

/** Ingredients a page flags or a free-from claim turns on. A list that disagrees with another about one of these cannot decide it. */
const CONTESTABLE: readonly RegExp[] = [
  /paraben\b/i,
  /2-bromo-2-nitropropane|bronopol|dmdm hydantoin|imidazolidinyl urea|diazolidinyl urea|quaternium-15|hydroxymethylglycinate|formaldehyde/i,
  /isothiazolinone/i,
  /^(?:parfum|fragrance|perfume|aroma)\b|\(?(?:parfum|fragrance)\)?$/i,
  /^alcohol(?: denat\.?)?$|^sd alcohol/i,
  /triclosan|hydroquinone|phthalate/i,
  ...HORMONE_DISRUPTORS_RED,
  ...MARINE_HARM_RED,
];

export function isContestable(name: string): boolean {
  return CONTESTABLE.some((re) => re.test(name.trim()));
}

/** Compare names the way two lists spell them: case, spacing, a trailing percentage or note in brackets, and a leading "*" do not count. */
export function nameKey(name: string): string {
  return name.toLowerCase().replace(/^\W+/, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** What the brand says the product is free of, as the words it uses, mapped to what those words cover in a list. */
const FREE_FROM_TERMS: { words: RegExp; covers: RegExp; label: string }[] = [
  { words: /^parabens?$/i, covers: /paraben\b/i, label: "parabens" },
  { words: /^(?:fragrance|perfume|parfum)s?$/i, covers: /^(?:parfum|fragrance|perfume|aroma)\b|\(?(?:parfum|fragrance)\)?$/i, label: "fragrance" },
  { words: /^(?:oxybenzone|benzophenone-?3)$/i, covers: /benzophenone-3|oxybenzone/i, label: "oxybenzone" },
  { words: /^(?:omc|octinoxate|octyl methoxycinnamate|ethylhexyl methoxycinnamate)$/i, covers: /^\s*(?:ethylhexyl|octyl)\s+methoxycinnamate\b|\boctinoxate\b/i, label: "octinoxate (OMC)" },
  { words: /^alcohol$/i, covers: /^alcohol(?: denat\.?)?$|^sd alcohol/i, label: "alcohol" },
  { words: /^formaldehyde$/i, covers: /2-bromo-2-nitropropane|bronopol|dmdm hydantoin|imidazolidinyl urea|diazolidinyl urea|quaternium-15|hydroxymethylglycinate|formaldehyde/i, label: "formaldehyde releasers" },
];

/** The free-from subjects a piece of brand text states: "Paraben-free", "Oxybenzone & OMC Free", "free from parabens and fragrance", "no parabens", "without fragrance". */
export function freeFromSubjects(text: string): { covers: RegExp; label: string }[] {
  const t = text.replace(/&#\d+;|&[a-z]+;/gi, " ").replace(/\s+/g, " ");
  const phrases: string[] = [];
  for (const m of t.matchAll(/((?:[a-z0-9]+(?:-[0-9]+)?\s*(?:&|and|,|\/)\s*)*[a-z0-9]+(?:-[0-9]+)?)[\s-]+free\b/gi)) phrases.push(m[1]);
  // After "no", "without" or "free from" a subject can be a few words ("no artificial perfume or colour"); its last word is what it is about.
  const item = "[a-z0-9]+(?:-[0-9]+)?(?:\\s+[a-z0-9]+(?:-[0-9]+)?){0,2}";
  for (const m of t.matchAll(new RegExp(`\\b(?:free\\s+(?:from|of)|without|no|zero)\\s+((?:${item}\\s*(?:&|\\band\\b|,|\\/|\\bor\\b)\\s*)*${item})`, "gi"))) phrases.push(m[1]);
  const found = new Map<string, { covers: RegExp; label: string }>();
  for (const p of phrases) {
    for (const word of p.split(/\s*(?:&|\band\b|,|\/|\bor\b)\s*/i).map((w) => w.trim()).filter(Boolean)) {
      // "harsh parabens" or "added fragrance": the last word is the subject.
      const subject = word.split(/\s+/).pop() ?? "";
      const term = FREE_FROM_TERMS.find((f) => f.words.test(subject));
      if (term) found.set(term.label, { covers: term.covers, label: term.label });
    }
  }
  return [...found.values()];
}

/** Ingredients of `chosen` we would flag that at least one other entry for the same product does not list. A list in `others` shorter than three names is no evidence. */
export function entriesDisagree(chosen: string[], others: { source: string; ingredients: string[] }[]): ListDoubt[] {
  const usable = others.filter((o) => o.ingredients.length >= 3);
  if (!usable.length) return [];
  const doubts: ListDoubt[] = [];
  for (const name of chosen) {
    if (!isContestable(name)) continue;
    const key = nameKey(name);
    const missing = usable.filter((o) => !o.ingredients.some((i) => nameKey(i) === key));
    if (missing.length) {
      doubts.push({
        ingredient: name,
        reason: "entries-disagree",
        detail: `${missing.length} of ${usable.length + 1} INKEE Decoder entries for this product do not list ${name}, so we cannot confirm it is in the formula on sale.`,
      });
    }
  }
  return doubts;
}

/** Ingredients of a third-party list that the brand's own words say the product is free of. `statements` are the product's name and the free-from claims taken from the brand's pages. */
export function brandSaysFree(list: string[], statements: string[]): ListDoubt[] {
  const subjects = statements.flatMap(freeFromSubjects);
  if (!subjects.length) return [];
  const doubts: ListDoubt[] = [];
  for (const name of list) {
    const s = subjects.find((x) => x.covers.test(name.trim()));
    if (s) doubts.push({
      ingredient: name,
      reason: "brand-says-free",
      detail: `The brand says this product is free of ${s.label}, but the third-party list we found names ${name}. That list may be an older or other formula, so ${name} is not confirmed.`,
    });
  }
  return doubts;
}

/** One doubt per ingredient, first reason kept. */
export function mergeDoubts(...groups: ListDoubt[][]): ListDoubt[] {
  const seen = new Set<string>();
  return groups.flat().filter((d) => {
    const key = nameKey(d.ingredient);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The list without the doubted ingredients. */
export function withoutDoubted(list: string[], doubts: ListDoubt[]): string[] {
  if (!doubts.length) return list;
  const out = new Set(doubts.map((d) => nameKey(d.ingredient)));
  return list.filter((n) => !out.has(nameKey(n)));
}

/** Whether a list from this kind of source can be doubted: everything except the brand's own page and a list the owner typed from the pack. */
export function isThirdPartyOrigin(origin: string | undefined): boolean {
  return origin !== "brand-page" && origin !== "owner-supplied";
}
