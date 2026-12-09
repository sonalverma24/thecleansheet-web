/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · /ingredients directory: list rows and detail records

   The directory used to serialise every field of all ~2,600 ingredients into the page (3.5 MB, of which 2.1 MB was text only
   the detail panel shows: safety notes, sources, limits, other markets). Now the page carries one compact row per ingredient,
   just what the list shows, searches and filters on, and the panel fetches the full record from /api/ingredients/<slug> when
   someone opens it.

   Imported by the client directory, so it stays free of the ingredient database and server code (text-negation is zero-dep).
──────────────────────────────────────────────────────────────── */

import { hasUnnegatedMatch } from "@/lib/text-negation";

/** The detail panel's record: the fields it shows, all strings. */
export interface DirectoryIngredient {
  INCI_Name: string;
  CAS_Number: string;
  EC_Number: string;
  Chemical_Name: string;
  Function: string;
  Category_Name: string;
  Ingredient_Origin: string;
  Concern_Level_TCS: string;
  EU_Status: string;
  EU_Annex: string;
  India_Status: string;
  US_FDA_Status: string;
  Korea_Status: string;
  Vegan: string;
  Natural_ISO16128: string;
  SVHC_Flag: string;
  CMR_Flag: string;
  Allergen_Flag: string;
  Endocrine_Flag: string;
  Max_Concentration_EU: string;
  Max_Concentration_India: string;
  Baby_Restriction: string;
  Common_Products: string;
  Key_Safety_Notes: string;
  Source_Reference: string;
  Last_Updated: string;
}

export const DETAIL_FIELDS = [
  "INCI_Name", "CAS_Number", "EC_Number", "Chemical_Name", "Function", "Category_Name", "Ingredient_Origin",
  "Concern_Level_TCS", "EU_Status", "EU_Annex", "India_Status", "US_FDA_Status", "Korea_Status", "Vegan", "Natural_ISO16128",
  "SVHC_Flag", "CMR_Flag", "Allergen_Flag", "Endocrine_Flag", "Max_Concentration_EU", "Max_Concentration_India",
  "Baby_Restriction", "Common_Products", "Key_Safety_Notes", "Source_Reference", "Last_Updated",
] as const satisfies readonly (keyof DirectoryIngredient)[];

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

/** The detail record for one stored ingredient (core row or discovered row), every field a string. */
export function toDetail(row: object): DirectoryIngredient {
  const r = row as Record<string, unknown>;
  const out = {} as Record<string, string>;
  for (const k of DETAIL_FIELDS) out[k] = str(r[k]);
  return out as unknown as DirectoryIngredient;
}

/* ── Flags ── one number per row instead of six strings. */
export const FLAG = { SVHC: 1, CMR: 2, Allergen: 4, Endocrine: 8, Vegan: 16, "Baby Caution": 32 } as const;
export type FlagName = keyof typeof FLAG;

const set = (v: string | undefined) => !["none", "no", ""].includes((v ?? "").trim().toLowerCase());

/** The same tests the directory applied to the full record before (SVHC/Endocrine "yes"; CMR/Allergen/Baby anything but none). */
export function flagsOf(d: Pick<DirectoryIngredient, "SVHC_Flag" | "CMR_Flag" | "Allergen_Flag" | "Endocrine_Flag" | "Vegan" | "Baby_Restriction">): number {
  let f = 0;
  if (d.SVHC_Flag?.toLowerCase() === "yes") f |= FLAG.SVHC;
  if (set(d.CMR_Flag)) f |= FLAG.CMR;
  if (set(d.Allergen_Flag)) f |= FLAG.Allergen;
  if (d.Endocrine_Flag?.toLowerCase() === "yes") f |= FLAG.Endocrine;
  if (d.Vegan === "Yes") f |= FLAG.Vegan;
  if (set(d.Baby_Restriction)) f |= FLAG["Baby Caution"];
  return f;
}

export const hasFlag = (flags: number, name: FlagName) => (flags & FLAG[name]) !== 0;

/* ── Regulatory status ── the list shows one word per market. Negation-aware: "not restricted or prohibited" is Permitted. */
export type StatusWord = "" | "Banned" | "Restricted" | "Permitted";

/** "" for no status / "Not evaluated", a word for the three known states, otherwise the stored text as written. */
export function statusWord(status: string | undefined): string {
  const s = (status ?? "").trim();
  if (!s || s === "Not evaluated") return "";
  if (hasUnnegatedMatch(s, /\b(banned|prohibited)\b/)) return "Banned";
  if (hasUnnegatedMatch(s, /\brestricted\b/)) return "Restricted";
  if (s.toLowerCase().includes("permitted")) return "Permitted";
  return s;
}

/** One list row. Short keys on purpose: there are ~2,600 of these in the page payload. */
export interface DirectoryRow {
  /** INCI name */
  n: string;
  /** chemical name, only when it differs from the INCI name */
  c?: string;
  /** CAS number */
  cas?: string;
  /** function (searched in full; the list shows the first part) */
  f?: string;
  /** concern level as stored */
  lvl: string;
  /** FLAG bits */
  fl: number;
  /** EU and India status words (statusWord) */
  eu?: string;
  in?: string;
}

export function toRow(d: DirectoryIngredient): DirectoryRow {
  const row: DirectoryRow = { n: d.INCI_Name, lvl: d.Concern_Level_TCS ?? "", fl: flagsOf(d) };
  if (d.Chemical_Name && d.Chemical_Name !== d.INCI_Name) row.c = d.Chemical_Name;
  if (d.CAS_Number) row.cas = d.CAS_Number;
  if (d.Function) row.f = d.Function;
  const eu = statusWord(d.EU_Status);
  const ind = statusWord(d.India_Status);
  if (eu) row.eu = eu;
  if (ind) row.in = ind;
  return row;
}
