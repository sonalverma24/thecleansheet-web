/* Product identity + INCI sanity helpers.

   Two searches for the same product must land on the same stored review even when
   the model words the product name differently ("… SPF 50 PA++++ Ultra Light
   Fluid" vs "… Ultra Light Fluid SPF 50 PA++++"). A slug built from the raw name is
   order-sensitive, so identity is decided here instead: brand + order-insensitive
   name tokens, backed by the ingredient list when one name is a subset of the
   other. Pure functions only, so the same logic serves the engine and the merge
   script. */

import { brandNameVariants, canonicalizeBrand } from "@/lib/verified-store";

const FILLER = new Set(["the", "and", "with", "for", "by", "of", "a", "an", "new", "pa", "plus"]);

const words = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);

/** Order-insensitive identity tokens for a product name. The brand's own words
    are dropped (a name that repeats the brand must equal one that doesn't) along
    with filler and the "PA++++" rating, which carry no product identity. */
export function nameTokens(productName: string, brand: string): Set<string> {
  const brandWords = new Set(words(canonicalizeBrand(brand)));
  return new Set(words(productName).filter((w) => !brandWords.has(w) && !FILLER.has(w)));
}

export function brandKey(brand: string): string {
  return words(canonicalizeBrand(brand)).join(" ");
}

const compact = (s: string) => s.toLowerCase().normalize("NFKD").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");

/** Does an ingredient-database entry belong to `brand`? The entry anchors a review's
    name, slug, photo and ingredient list, so an entry from another brand turns the
    review into a hybrid (e.g. Minimalist's SPF 50 review stored under a Boost Lab
    serum's name, INCI and photo). Uses the brand the database's own page names when
    there is one; otherwise the brand must appear in the entry's name or slug.
    Spellings are compared without punctuation ("Dr Sheth's" = "dr-sheth-s") and across
    known rebrands ("Minimalist" = "Be Minimalist"). Fails closed: an entry that names
    no brand we can see is not treated as a match. */
export function entryMatchesBrand(
  entry: { productName: string; slug: string; pageBrand?: string | null },
  brand: string,
): boolean {
  const variants = brandNameVariants(canonicalizeBrand(brand)).map(compact).filter((v) => v.length >= 2);
  if (!variants.length) return false;
  if (entry.pageBrand) {
    const pb = compact(entry.pageBrand);
    if (pb && variants.some((v) => pb === v || pb.includes(v) || v.includes(pb))) return true;
  }
  const hay = `${compact(entry.productName)} ${compact(entry.slug)}`;
  return variants.some((v) => hay.includes(v));
}

const normInci = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "");

/** Share of ingredients in common (Jaccard) between two INCI lists, 0 to 1. */
export function inciSimilarity(a: string[], b: string[]): number {
  const A = new Set(a.map(normInci).filter(Boolean));
  const B = new Set(b.map(normInci).filter(Boolean));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const x of A) if (B.has(x)) shared++;
  return shared / (A.size + B.size - shared);
}

const isSubset = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));

export interface IdentityCandidate {
  productName: string;
  brand: string;
  inci?: string[] | null;
}

/** True when two records describe the same product: same brand, and either the
    same name tokens in any order, or one name containing the other with a
    near-identical ingredient list (the "same formula, longer name" case). */
export function isSameProduct(a: IdentityCandidate, b: IdentityCandidate): boolean {
  if (brandKey(a.brand) !== brandKey(b.brand)) return false;
  const ta = nameTokens(a.productName, a.brand);
  const tb = nameTokens(b.productName, b.brand);
  if (!ta.size || !tb.size) return false;
  if (ta.size === tb.size && isSubset(ta, tb)) return true;
  if (!isSubset(ta, tb) && !isSubset(tb, ta)) return false;
  return !!a.inci?.length && !!b.inci?.length && inciSimilarity(a.inci, b.inci) >= 0.95;
}

/** Stricter than isSameProduct, for unattended merges: same brand, identical name
    tokens, and ingredient lists that are exactly equal (or both missing). */
export function isStrictDuplicate(a: IdentityCandidate, b: IdentityCandidate): boolean {
  if (brandKey(a.brand) !== brandKey(b.brand)) return false;
  const ta = nameTokens(a.productName, a.brand);
  const tb = nameTokens(b.productName, b.brand);
  if (!ta.size || ta.size !== tb.size || !isSubset(ta, tb)) return false;
  const ia = a.inci ?? [], ib = b.inci ?? [];
  if (!ia.length && !ib.length) return true;
  return ia.length >= 3 && inciSimilarity(ia, ib) === 1;
}

/** Does a marketplace page title name THIS product? Used before a scraped listing is
    allowed to corroborate a claim: "Cetaphil Gentle Skin Cleanser …" must not stand
    in for "Cetaphil Facial Cleanser". At least 75% of the product's own name words
    (brand, filler and a trailing plural "s" ignored) must appear in the title. */
export function titleIdentifiesProduct(title: string | null | undefined, brand: string, productName: string): boolean {
  if (!title) return false;
  const stem = (w: string) => (w.length > 3 ? w.replace(/s$/, "") : w);
  const want = [...nameTokens(productName, brand)].map(stem);
  if (!want.length) return false;
  const have = new Set([...nameTokens(title, brand)].map(stem));
  return want.filter((w) => have.has(w)).length / want.length >= 0.75;
}

/* ── INCI sanity ─────────────────────────────────────────────── */

export interface InciCheck {
  list: string[];
  /** Human-readable problems found; empty means the list is clean. */
  issues: string[];
  /** False when the list is still unusable after repair and must not be scored. */
  ok: boolean;
}

const MAX_ITEM_LEN = 80;

/** Repair what can be repaired deterministically, flag the rest. An INCI list is
    comma-separated single names, so an item joined with " and " is a transcription
    slip: it is split back into its parts. Sentences, bullet fragments and empty
    or numeric tokens mean the text was not an ingredient list at all. */
export function sanitizeInciList(raw: string[]): InciCheck {
  const issues: string[] = [];
  const out: string[] = [];
  for (const item of raw) {
    const t = item.replace(/\s+/g, " ").trim();
    if (!t) continue;
    if (t.length > MAX_ITEM_LEN || t.split(" ").length > 9 || /^(free from|without|no|with|contains|made)\b/i.test(t)) { issues.push(`not an ingredient name: "${t.slice(0, 40)}…"`); continue; }
    const parts = /\s(?:and|&)\s/i.test(t) ? t.split(/\s+(?:and|&)\s+/i).map((s) => s.trim()).filter(Boolean) : [t];
    if (parts.length > 1) issues.push(`joined items split: "${t}"`);
    for (const p of parts) {
      if (p.length > MAX_ITEM_LEN || p.split(" ").length > 9) { issues.push(`not an ingredient name: "${p.slice(0, 40)}…"`); continue; }
      if (/^[\d\s.%]+$/.test(p) || !/[a-z]/i.test(p)) { issues.push(`non-INCI token: "${p}"`); continue; }
      out.push(p);
    }
  }
  const seen = new Set<string>();
  const list = out.filter((x) => { const k = normInci(x); if (seen.has(k)) return false; seen.add(k); return true; });
  const rejected = issues.filter((i) => !i.startsWith("joined")).length;
  return { list, issues, ok: list.length >= 3 && rejected <= Math.max(1, Math.floor(raw.length * 0.1)) };
}
