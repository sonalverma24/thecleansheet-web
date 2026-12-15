/* Type-ahead suggestions for the analyser's search box: products we have already analysed whose brand and name match what has been typed so far.

   Pure: it is handed the rows (src/lib/analysed-catalogue.ts) and a rule for which of them may be offered, and reads nothing itself. Choosing a suggestion
   opens that product's saved analysis, so nothing is analysed, spent or saved. A pasted link is never matched: it goes to the analyser as before. */

import type { CatalogueRow } from "@/lib/analysed-catalogue";

export const MAX_TYPEAHEAD = 6;
/** Fewer letters than this match too much to be useful. */
export const MIN_TYPEAHEAD_CHARS = 2;

export interface TypeaheadSuggestion {
  slug: string;
  name: string;
  brand: string;
}

/** Lower-case words of letters and digits, accents and apostrophes removed, "&" read as "and": "Kiehl's" is "kiehls". */
const words = (s: string): string[] =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’`´]/g, "")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const looksLikeLink = (q: string): boolean => /^\s*(https?:\/\/|www\.)/i.test(q) || /\.(com|in|co|net|org)\b\/?/i.test(q);

/** The analysed products whose brand and name hold every typed word as the start of one of their words, best first. */
export function typeaheadMatches(rows: CatalogueRow[], query: string, servable: (row: CatalogueRow) => boolean, limit = MAX_TYPEAHEAD): TypeaheadSuggestion[] {
  if (looksLikeLink(query)) return [];
  const typed = words(query);
  if (typed.join("").length < MIN_TYPEAHEAD_CHARS) return [];

  const seen = new Set<string>();
  const scored: { row: CatalogueRow; score: number }[] = [];
  for (const row of rows) {
    if (seen.has(row.slug) || !row.name.trim()) continue;
    const nameWords = words(row.name);
    const brandWords = words(row.brand);
    const all = [...brandWords, ...nameWords];
    if (!typed.every((t) => all.some((w) => w.startsWith(t)))) continue;
    if (!servable(row)) continue;
    seen.add(row.slug);

    let score = 0;
    // Typed in the order the product reads ("cetaphil gentle" for "Cetaphil Gentle Skin Cleanser") ranks above the same words scattered.
    const phrase = typed.join(" ");
    if (all.join(" ").startsWith(phrase) || nameWords.join(" ").startsWith(phrase)) score += 4;
    else if (` ${all.join(" ")}`.includes(` ${phrase}`)) score += 2;
    // Whole words typed rank above halves.
    score += typed.filter((t) => all.includes(t)).length;
    scored.push({ row, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.row.name.length - b.row.name.length || a.row.name.localeCompare(b.row.name))
    .slice(0, limit)
    .map(({ row }) => ({ slug: row.slug, name: row.name, brand: row.brand }));
}
