/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Name checks on a declared ingredient list

   A label can print a name our reference does not recognise because the name itself is off: a typing slip ("Argania Spinsosa"), two ingredients run
   together by a missing comma, or an older name the INCI list has since replaced ("Ceramide 3" is now Ceramide NP). Today such an entry just reads as not
   in our reference, with no hint why.

   Taken from the TCS Product Intelligence v2 skill's rule (owner, 2026-12-03): keep an unclear name exactly as declared, never correct or split it
   silently, and say what it may be so a person can confirm it. So this module only DESCRIBES: it never changes the list, never feeds the lookup, the
   safety screens, the regulatory panel or the rating. The page shows the name as printed with a "Name check" note beside it.

   Only entries the reference does not resolve are checked, and each rule is narrow so a real name is not questioned:
     - old-name:  a fixed table of renamed INCI names (the ceramide numbers).
     - shorthand: an everyday or reversed name ("Vit E", "EDTA Disodium"), the cases inci-normalise suggests for.
     - spelling:  the whole name is one or two letter edits from exactly one reference name, or one word of it is one edit from exactly one reference
                  word and that word is not itself a reference word. Never when numbers differ (PEG-40 is not PEG-60), never for British and American
                  spellings ("Hydrolysed"), never for a plural.
     - joined:    the name splits into two parts that each resolve in the reference.
──────────────────────────────────────────────────────────────── */

import { ALL_INGREDIENTS } from "@/lib/ingredient-utils";
import { lookupIngredient, normIngredient } from "@/lib/ingredient-db";

export type NameCheckKind = "old-name" | "shorthand" | "spelling" | "joined";

export interface NameCheck {
  /** Position in the list as declared. */
  index: number;
  /** The entry exactly as declared. */
  name: string;
  kind: NameCheckKind;
  /** One plain sentence for the page. */
  detail: string;
}

/* Ceramides renamed from numbers to letter codes in the INCI list. */
/* Everyday names and reversed names a label uses instead of the INCI name (the same cases inci-normalise suggests for, worded for a shopper). */
const COMMON_NAMES: [RegExp, string][] = [
  [/^vit(amin)? ?e$/, "A common name, not the INCI name. Usually Tocopherol or Tocopheryl Acetate; the label does not say which."],
  [/^vit(amin)? ?c$/, "A common name, not the INCI name. Usually Ascorbic Acid or one of its derivatives; the label does not say which."],
  [/^sugandh(it|ita)? dravy(a|as)$/, "Hindi for a fragrant substance; probably the fragrance (Parfum), which the label does not itemise."],
  [/^edta (disodium|trisodium|tetrasodium)$/, "The words are in reverse order; the INCI name puts the salt first, as in Disodium EDTA."],
];

/* Label names that are a common mistake for one INCI name. */
const MISNOMERS: Record<string, string> = {
  "tocopherol acetate": "Tocopheryl Acetate",
};

const OLD_NAMES: Record<string, string> = {
  "ceramide 1": "Ceramide EOP",
  "ceramide 2": "Ceramide NS",
  "ceramide 3": "Ceramide NP",
  "ceramide iii": "Ceramide NP",
  "ceramide 6 ii": "Ceramide AP",
  "ceramide 9": "Ceramide EOS",
};

export interface NameCheckReference {
  /** Display name for each normalised reference key. */
  names: ReadonlyMap<string, string>;
  /** Every word of every reference name. */
  words: ReadonlySet<string>;
  resolves: (name: string) => boolean;
}

function buildReference(): NameCheckReference {
  const names = new Map<string, string>();
  const words = new Set<string>();
  for (const row of ALL_INGREDIENTS) {
    for (const raw of [row.INCI_Name, ...(/\(([^)]*)\)/.exec(row.INCI_Name ?? "")?.slice(1) ?? [])]) {
      const key = fullKey(raw ?? "");
      if (!key) continue;
      if (!names.has(key)) names.set(key, (raw ?? "").replace(/\s*\([^)]*\)\s*/g, " ").trim());
      for (const w of key.split(" ")) if (w) words.add(w);
    }
  }
  return { names, words, resolves: (name) => !!lookupIngredient(name) };
}

let cached: NameCheckReference | null = null;
const reference = (): NameCheckReference => (cached ??= buildReference());

/** Typing-slip distance: a letter added, dropped, or two neighbours swapped is one edit; a letter REPLACED by another costs two, because one changed
    letter is usually another substance (Nitrate and Citrate, Linoleic and Linolenic are both real). Stops early past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 2));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** The whole name as one comparison key: brackets dropped, "C12-C15" read as "C12-15", punctuation to spaces. Unlike normIngredient it keeps what follows a "/". */
const fullKey = (s: string): string =>
  s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/-c(\d)/g, "-$1").replace(/[^a-z0-9]+/g, " ").trim();
const squash = (s: string): string => s.replace(/[^a-z0-9]/g, "");

/* Spelling conventions, not mistakes: British and American forms, and a plural. */
const variantKey = (s: string): string =>
  s.replace(/ph/g, "f").replace(/our\b/g, "or").replace(/ae/g, "e").replace(/is(e|ed|ing|ation)\b/g, "iz$1").replace(/ys(e|ed|is)\b/g, "yz$1")
    .replace(/aluminium/g, "aluminum").replace(/liquorice/g, "licorice").replace(/(in)e\b/g, "$1").replace(/(\w{4,})s\b/g, "$1");
const digits = (s: string): string => s.replace(/[^0-9]/g, "");

/* Real names one typing slip from a reference name: never questioned. Found by running the check over every stored analysis (2026-12-03). */
const REAL_NEAR_MISSES = /\b(linolenic|linolenate|ethylresorcinol|limon|sulfated)\b/;
/* A methyl and an ethyl compound are different substances, one letter apart. */
const alkylOnly = (a: string, b: string): boolean => a.replace(/methyl/g, "ethyl") === b.replace(/methyl/g, "ethyl");

/** The one candidate within `max` edits of `key`, or null when there is none or more than one. */
function uniqueNear(key: string, candidates: Iterable<string>, max: number): string | null {
  let found: string | null = null;
  for (const c of candidates) {
    if (c === key || digits(c) !== digits(key) || alkylOnly(c, key) || variantKey(c) === variantKey(key) || squash(variantKey(c)) === squash(variantKey(key))) continue;
    if (editDistance(key, c, max) <= max) {
      if (found !== null) return null;
      found = c;
    }
  }
  return found;
}

function spellingCheck(key: string, ref: NameCheckReference): string | null {
  // Only spacing, hyphens or an accepted spelling differ from a reference name ("Methyl Paraben", "Glycerine"): readable as declared, nothing to check.
  if (REAL_NEAR_MISSES.test(key)) return null;
  const loose = squash(variantKey(key));
  const bare = squash(key);
  for (const k of ref.names.keys()) if (squash(k) === bare || squash(variantKey(k)) === loose) return null;
  // The whole name: one typing slip. (Two let real substances through: PPG-12 Dimethicone read as PEG-12 Dimethicone, Citrus Limon as Citrus Limonum.)
  if (key.replace(/ /g, "").length >= 8) {
    const near = uniqueNear(key, ref.names.keys(), 1);
    if (near) return ref.names.get(near) ?? null;
  }
  // One word of it, of seven letters or more, that is not a reference word but is one edit from exactly one.
  const words = key.split(" ");
  // Only a name made of one unfamiliar word among familiar ones: a name full of words we do not hold is not something we can judge.
  if (words.filter((w) => w.length >= 4 && !/\d/.test(w) && !ref.words.has(w)).length !== 1) return null;
  const unknown = words.filter((w) => w.length >= 7 && !/\d/.test(w) && !ref.words.has(w));
  if (unknown.length !== 1) return null;
  const near = uniqueNear(unknown[0], ref.words, 1);
  return near ? `${unknown[0]} → ${near}` : null;
}

function joinedCheck(raw: string, ref: NameCheckReference): [string, string] | null {
  // A blend written with "(and)" or "&" declares two ingredients on purpose; that is not a missing comma.
  if (/\(and\)|&|\band\b/i.test(raw)) return null;
  const words = raw.replace(/\([^)]*\)/g, " ").split(/\s+/).filter(Boolean);
  if (words.length < 3) return null;
  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(" ");
    const right = words.slice(i).join(" ");
    if (left.length >= 4 && right.length >= 4 && ref.resolves(left) && ref.resolves(right)) return [left, right];
  }
  return null;
}

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Name checks for a declared list, in list order. An entry the reference resolves is never checked. */
export function nameChecksFor(inci: readonly string[], ref: NameCheckReference = reference()): NameCheck[] {
  const out: NameCheck[] = [];
  inci.forEach((name, index) => {
    if (!name?.trim() || ref.resolves(name)) return;
    const key = normIngredient(name);
    if (!key) return;
    const renamed = OLD_NAMES[key];
    if (renamed) {
      out.push({ index, name, kind: "old-name", detail: `An older name. The current INCI name is ${renamed}.` });
      return;
    }
    const misnomer = MISNOMERS[key];
    if (misnomer) {
      out.push({ index, name, kind: "spelling", detail: `A common label name for ${misnomer}, the INCI name.` });
      return;
    }
    const common = COMMON_NAMES.find(([re]) => re.test(key));
    if (common) {
      out.push({ index, name, kind: "shorthand", detail: common[1] });
      return;
    }
    const spelt = spellingCheck(fullKey(name), ref);
    if (spelt) {
      const [from, to] = spelt.split(" → ");
      out.push({
        index,
        name,
        kind: "spelling",
        detail: to ? `Possibly a misspelling: "${titleCase(from)}" may be "${titleCase(to)}".` : `Possibly a misspelling of ${spelt}.`,
      });
      return;
    }
    const joined = joinedCheck(name, ref);
    if (joined) out.push({ index, name, kind: "joined", detail: `May be two ingredients with a missing comma: ${joined[0]}, and ${joined[1]}.` });
  });
  return out;
}
