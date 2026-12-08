/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ - INCI ground-truth fetcher
   Pulls a product's real ingredient list from INCIDecoder (via the
   keyless Jina reader) so the review engine grades "free-from" and
   ingredient-presence claims against fact, not the model's recall.
──────────────────────────────────────────────────────────────── */

import { fetchPageMarkdown as fetchMarkdown } from "@/lib/scrape";
import { promisedActivesMet } from "@/lib/ingredient-intel";
import { withoutDoubted, type ListDoubt } from "@/lib/list-doubts";

export interface INCIResult {
  productName: string;
  slug: string;          // canonical INCIDecoder product slug (repository key)
  ingredients: string[];
  tags: string[];        // e.g. "alcohol-free", "fragrance-free" (as INCIDecoder labels them)
  source: string;        // INCIDecoder product URL
  imageUrl: string | null; // product front photo hosted by INCIDecoder (no API key needed)
  /** The ingredient line exactly as retrieved (markdown link targets removed), kept as
      the quoted source text for the evidence envelope. */
  sourceQuote?: string;
  /** True when the quote cap or the parser's read window cut the ingredient line, so the
      quote (and the parsed list) stop short of the full list and cannot anchor it. */
  sourceQuoteTruncated?: boolean;
  /** The product title INCIDecoder gives the page itself ("Title:" line, minus the site
      suffix). Null when the page has none: `productName` then falls back to the slug,
      which is not the page's own title and must not be used to match a product. */
  pageTitle?: string | null;
  /** The brand INCIDecoder links from the page heading, when present. */
  pageBrand?: string | null;
  /** Other Decoder entries for the same product, read so their lists can be compared with this one (src/lib/list-doubts.ts). INKEE keeps several user-made
      entries for one product, and they can be different formulas: Simple Hydrating Light Moisturizer has five, one of them a 2020 list with parabens (2026-12-01). */
  siblings?: { source: string; ingredients: string[] }[];
}

/* The longest quote kept for an ingredient line, and how much of the page after the
   "Ingredients overview" heading the parser reads. */
const QUOTE_CAP = 2000;
const SECTION_WINDOW = 8000;

/* Same product word, different spelling. Without this, the real "Cicaplast
   Baume B5" does not group with a "Cicaplast Balm" query. */
const VARIANT_WORDS: Record<string, string> = {
  baume: "balm", baum: "balm",
  creme: "cream", crema: "cream", krem: "cream",
  gelee: "gel", lait: "lotion", leche: "lotion",
  serum: "serum", sérum: "serum",
  huile: "oil", aceite: "oil",
  // British and American spellings of one product: "Simple Hydrating Light Moisturiser" and "... Moisturizer" are one product (2026-12-01).
  moisturiser: "moisturizer", moisturising: "moisturizing", moisturisers: "moisturizer", moisturizers: "moisturizer",
};

function canonWord(t: string): string {
  return VARIANT_WORDS[t] ?? t;
}

function tokens(s: string): string[] {
  return (s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g) || [])
    .filter((t) => t.length > 1)
    .map(canonWord);
}

/* What the product NAME promises must actually appear in the ingredient list.
   INCIDecoder is user-editable, so a mislabelled duplicate can string-match a
   query exactly; checking the actives the name implies is what catches it
   (e.g. a "Cicaplast B5" entry with no Panthenol and no Madecassoside is the
   wrong entry, however well its title matches). The active-identity knowledge
   (B5=Panthenol, Cica=Centella/Madecassoside, HA=Sodium Hyaluronate…) lives in
   the shared ingredient intelligence layer, not in a private list here. */
const markerScore = (text: string, ingredients: string[]): number => promisedActivesMet(text, ingredients);

/* Confidence guards for resolveINCI - precision over coverage. Anchoring the
   review to the wrong product is worse than an honest "couldn't retrieve the
   INCI" (which the engine turns into a clearly limited review). */
const MIN_OVERLAP = 0.2;
/** The most other entries for one product read for comparison. */
const MAX_SIBLINGS = 4;
// Leading words that are not brands (so the "brand slot" heuristic skips them).
const BRAND_SKIP = new Set(["the", "and", "for", "with", "new", "pro", "our"]);
// Words that carry no product identity when two names are compared (as product-identity.ts treats them).
const NAME_FILLER = new Set(["the", "and", "with", "for", "by", "of", "an", "new", "plus"]);

/** Does a Decoder entry's name name the product asked for, and not a neighbouring variant? Yes when the entry carries at least 75% of the query's
    words, or when the entry's whole name (three words or more) sits inside a longer retailer-style query. Otherwise the entry has a word the query
    lacks while missing words the query has: another variant of the line. "Garnier Micellar Water Sensitive Skin" does not name "Garnier Skin Naturals
    Micellar Oil-Infused Cleansing Water" (it lacks oil, infused, naturals, cleansing and adds sensitive), and taking its list put the pink bottle's
    ingredients on the yellow bottle's page (2026-11-04). The same test as `pageTitleNamesProduct` in product-identity.ts, on this file's tokens (which
    read "baume" as "balm" and "creme" as "cream"), and without that module's database-backed brand lookup. Page codes ("Pond&#39;s"), linking words
    ("with", "and") and a plural "s" are ignored, so "Pond's Super Light Gel" and "Barrier Repair Face Moisturizer With Ceramides" still name their products. */
export function decoderEntryNamesQuery(entryName: string, query: string): boolean {
  const words = (s: string) => new Set(tokens(s.replace(/&#?[a-z0-9]+;/gi, "")).filter((t) => !NAME_FILLER.has(t)).map((t) => (t.length > 3 ? t.replace(/s$/, "") : t)));
  const want = words(query);
  const have = words(entryName);
  if (!want.size || !have.size) return false;
  const covered = [...want].filter((t) => have.has(t)).length / want.size;
  return covered >= 0.75 || (have.size >= 3 && [...have].every((t) => want.has(t)));
}

/** Whether an entry's name carries every word of the query (filler words and spelling aside): "Simple Kind To Skin Hydrating Light Moisturiser" carries every word of
    "Simple Hydrating Light Moisturizer"; "Simple Daily Skin Detox Ultra Light Moisturiser" lacks "Hydrating" and is another product. Stricter than
    decoderEntryNamesQuery, because an entry taken only for comparison must not be another product whose list then casts doubt on this one. */
export function entryHasEveryWord(entryName: string, query: string): boolean {
  const words = (s: string) => new Set(tokens(s.replace(/&#?[a-z0-9]+;/gi, "")).filter((t) => !NAME_FILLER.has(t)).map((t) => (t.length > 3 ? t.replace(/s$/, "") : t)));
  const want = words(query);
  const have = words(entryName);
  return want.size > 0 && [...want].every((t) => have.has(t));
}

/** Parse one INCIDecoder product page (Jina markdown) into its ingredient list. */
export function parseProductPage(page: string, slug: string): INCIResult | null {
  const idx = page.indexOf("## Ingredients overview");
  if (idx === -1) return null;
  const section = page.slice(idx, idx + SECTION_WINDOW);

  // The INCI line links each ingredient: [Name](…/ingredients/…)
  const sectionLines = section.split("\n").map((l) => l.trim());
  const lineAt = sectionLines.findIndex((l) => (l.match(/\/ingredients\//g) || []).length >= 3);
  if (lineAt === -1) return null;
  const inciLine = sectionLines[lineAt];
  // A list that runs to the end of a full window was cut by the window itself, so the
  // parsed list is not the whole list on the page.
  const windowCut = lineAt === sectionLines.length - 1 && section.length === SECTION_WINDOW && page.length > idx + SECTION_WINDOW;

  const ingredients = [...inciLine.matchAll(/\[([^\]]+)\]\([^)]*\/ingredients\/[^)]*\)/g)]
    .map((m) => m[1].replace(/​/g, "").replace(/\s+/g, " ").trim())
    .filter((name) => name && name.toLowerCase() !== "more");
  if (ingredients.length < 3) return null;

  const tags: string[] = [];
  if (/alcohol[\s-]?free/i.test(page)) tags.push("alcohol-free");
  if (/fragrance[\s&]*(?:and\s+)?(?:essential[\s-]?oil[\s-]?)?free/i.test(page)) tags.push("fragrance & essential-oil free");

  const titleMatch = page.match(/Title:\s*(.+?)\s+ingredients/i);
  const productName = titleMatch ? titleMatch[1].trim() : slug.replace(/-/g, " ");

  const imgMatch = page.match(/https:\/\/incidecoder-content[^\s)"']+?(?:photo|front)[^\s)"']*\.(?:jpe?g|png|webp)/i);
  const imageUrl = imgMatch ? imgMatch[0] : null;

  const quoteFull = inciLine.replace(/\]\([^)]*\)/g, "]").replace(/\s+/g, " ");
  const sourceQuote = quoteFull.slice(0, QUOTE_CAP);

  const brandMatch = page.match(/^#\s+\[([^\]]+)\]\(https?:\/\/(?:www\.)?(?:inci|inkee)decoder\.com\/brands\/[^)]*\)/m);
  const pageBrand = brandMatch ? brandMatch[1].replace(/\u200b/g, "").replace(/\s+/g, " ").trim() || null : null;

  return {
    productName, slug, ingredients, tags, source: `https://${/https?:\/\/(?:www\.)?inkeedecoder\.com/i.test(page) ? "inkeedecoder.com" : "incidecoder.com"}/products/${slug}`, imageUrl, sourceQuote,
    sourceQuoteTruncated: quoteFull.length > QUOTE_CAP || windowCut,
    pageTitle: titleMatch ? titleMatch[1].trim() || null : null,
    pageBrand,
  };
}

const PRODUCT_URL_RE = /^https?:\/\/(?:www\.)?(?:inci|inkee)decoder\.com\/products\/([a-z0-9-]+)\/?(?:[?#].*)?$/i;

/** The product slug of an INCIDecoder product URL, or null for any other URL. */
export function incidecoderProductSlug(url: string): string | null {
  return PRODUCT_URL_RE.exec(url.trim())?.[1]?.toLowerCase() ?? null;
}

export type IncidecoderFetch =
  | { status: "ok"; result: INCIResult }
  /** The page could not be retrieved (network, HTTP error, rate limit). */
  | { status: "fetch_failed" }
  /** The page was retrieved but carries no ingredient list this parser accepts. */
  | { status: "no_list" };

/** Re-fetch one INCIDecoder product page and parse it with the same parser the review
    engine uses. `fetchPage` is injectable so callers and tests can supply their own transport. */
export async function fetchIncidecoderProduct(
  url: string,
  fetchPage: (url: string) => Promise<string | null> = fetchMarkdown,
): Promise<IncidecoderFetch> {
  const slug = incidecoderProductSlug(url);
  if (!slug) return { status: "no_list" };
  const page = await fetchPage(`https://incidecoder.com/products/${slug}`);
  if (!page) return { status: "fetch_failed" };
  const result = parseProductPage(page, slug);
  return result ? { status: "ok", result } : { status: "no_list" };
}

export interface ProductCandidate {
  name: string;      // display name, for a "did you mean" prompt
  slug: string;
  overlap: number;   // 0..1 token overlap with the query
}

export interface INCIResolution {
  chosen: INCIResult | null;    // INCI of the resolved product (name + ingredients from the SAME product)
  distinct: ProductCandidate[]; // distinct candidate products, best match first
  ambiguous: boolean;           // 2+ distinct products match about equally -> ask the user
}

/** Collapse near-duplicate INCIDecoder entries of one product (e.g. "... Serum" and "... Serum 2"). */
function normalizeName(name: string): string {
  return tokens(name.replace(/\s+\d+$/, "")).join(" ");
}

/** The products a Decoder search page lists, with their display names. */
function decoderSearchEntries(search: string): { name: string; slug: string }[] {
  return [...search.matchAll(/\[([^\]]+)\]\((?:https:\/\/(?:www\.)?(?:inci|inkee)decoder\.com)?\/products\/([a-z0-9-]+)\)/gi)]
    .map((m) => ({ name: m[1].replace(/\s+/g, " ").trim(), slug: m[2] }))
    .filter((c) => c.slug !== "create" && c.name && !/^more$/i.test(c.name));
}

/** The product pages a Decoder search for `query` lists, as names and page addresses. Decoder's search wants every word it is given, so a short query
    ("Lacto Calamine Kaolin") finds what a long retailer name does not. Empty on any failure. */
export async function searchDecoderProducts(query: string, fetchPage: (url: string) => Promise<string | null> = fetchMarkdown): Promise<{ name: string; url: string }[]> {
  const q = query.trim();
  if (!q) return [];
  const search = await fetchPage(`https://incidecoder.com/search?query=${encodeURIComponent(q)}`).catch(() => null);
  if (!search) return [];
  const seen = new Set<string>();
  return decoderSearchEntries(search).flatMap((c) => {
    if (seen.has(c.slug)) return [];
    seen.add(c.slug);
    return [{ name: c.name, url: `https://inkeedecoder.com/products/${c.slug}` }];
  });
}

/** Resolve a free-text query to a single INCIDecoder product, or flag ambiguity.
    Never mixes one product's name with another's ingredients: the chosen INCI and its
    productName always come from the same entry. */
export async function resolveINCI(query: string): Promise<INCIResolution> {
  const empty: INCIResolution = { chosen: null, distinct: [], ambiguous: false };
  const q = query.trim();
  if (!q) return empty;

  const search = await fetchMarkdown(`https://incidecoder.com/search?query=${encodeURIComponent(q)}`);
  if (!search) return empty;

  // Candidate products with their display names, from the search results.
  const raw = decoderSearchEntries(search);
  if (!raw.length) return empty;

  const qTok = tokens(q);
  const overlapOf = (s: string) => {
    const st = new Set(tokens(s));
    return qTok.filter((t) => st.has(t)).length / Math.max(qTok.length, 1);
  };

  // Group duplicate entries of the same product; keep every slug so we can pick the
  // most complete entry WITHIN that one product later.
  const groups = new Map<string, { name: string; slugs: string[]; overlap: number }>();
  for (const c of raw) {
    const key = normalizeName(c.name);
    const ov = Math.max(overlapOf(c.slug), overlapOf(c.name));
    const g = groups.get(key);
    if (g) { g.slugs.push(c.slug); g.overlap = Math.max(g.overlap, ov); }
    else groups.set(key, { name: c.name, slugs: [c.slug], overlap: ov });
  }

  const rankedAll = [...groups.values()].sort((a, b) => b.overlap - a.overlap);
  const strong = rankedAll.filter((d) => d.overlap >= 0.5);
  const ranked = strong.length ? strong : rankedAll;
  const distinct: ProductCandidate[] = ranked.slice(0, 5).map((d) => ({ name: d.name, slug: d.slugs[0], overlap: d.overlap }));

  // Exact name match wins outright - this is what a click on a "did you mean?"
  // option sends back, so it must never re-trigger the question.
  const exact = ranked.find((d) => normalizeName(d.name) === normalizeName(q));

  // Ambiguous when the top two distinct products match about equally: ask, don't guess.
  if (!exact && ranked.length >= 2 && ranked[0].overlap - ranked[1].overlap < 0.2) {
    return { chosen: null, distinct, ambiguous: true };
  }

  // One clear product: pull ITS ingredients (most complete among its own duplicate entries).
  const top = exact ?? ranked[0];

  // Confidence + brand guard: if the best match is weak, or does not carry the
  // query's brand (its first distinctive token), do NOT anchor to it - return
  // unresolved so the engine runs an honest limited-INCI review instead of, say,
  // reviewing a Dot & Key product for a "Uriage …" query.
  if (!exact) {
    const qWords = q.toLowerCase().match(/[a-z0-9]+/g) || [];
    const brandTok = qWords.find((t) => t.length >= 3 && !BRAND_SKIP.has(t)) || "";
    const topTokens = new Set([...tokens(top.name), ...top.slugs[0].split("-")]);
    const hasBrand = !brandTok || topTokens.has(brandTok);
    if (top.overlap < MIN_OVERLAP || !hasBrand) {
      return { chosen: null, distinct, ambiguous: false };
    }
    // A neighbouring variant is not this product: no list beats the wrong product's list.
    if (!decoderEntryNamesQuery(top.name, q)) {
      return { chosen: null, distinct, ambiguous: false };
    }
  }
  // Inspect the leading entry AND any near-equal rival, then let the ingredient
  // lists decide. A title match alone is not proof of identity: INCIDecoder is
  // user-editable, so a mislabelled duplicate ("Cicaplast Balm") can match a
  // query exactly while the real product sits under another name ("Cicaplast
  // Baume B5"). Whichever entry actually carries the actives the name promises
  // wins.
  const inspect: { name: string; slug: string; overlap: number }[] = [];
  for (const slug of top.slugs.slice(0, 2)) inspect.push({ name: top.name, slug, overlap: top.overlap });
  for (const g of ranked) {
    // An exact product identity must never be replaced by a neighbouring variant.
    if (exact || inspect.length >= 3) break;
    if (g === top) continue;
    if (top.overlap - g.overlap > 0.34) continue;
    if (!decoderEntryNamesQuery(g.name, q)) continue;
    inspect.push({ name: g.name, slug: g.slugs[0], overlap: g.overlap });
  }

  let chosen: INCIResult | null = null;
  let bestScore = -1;
  const read = new Map<string, INCIResult>();
  for (const cand of inspect) {
    const page = await fetchMarkdown(`https://incidecoder.com/products/${cand.slug}`);
    if (!page) continue;
    const parsed = parseProductPage(page, cand.slug);
    if (!parsed) continue;
    read.set(cand.slug, parsed);
    // Promised actives dominate, then query overlap, then list completeness.
    const score =
      markerScore(`${q} ${cand.name}`, parsed.ingredients) * 100 +
      cand.overlap * 10 +
      Math.min(parsed.ingredients.length, 40) / 100;
    if (score > bestScore) { bestScore = score; chosen = parsed; }
  }
  if (!chosen) return { chosen, distinct, ambiguous: false };

  // Read the other entries that name the same product too, even when the title matched exactly: an exact title is one user's upload, not proof that its list is the
  // formula on sale. The engine compares their lists with the chosen one and holds back an ingredient we would flag that they do not all list (src/lib/list-doubts.ts).
  const pick = chosen;
  const siblingSlugs = [...new Set(ranked.flatMap((g) => (entryHasEveryWord(g.name, q) ? g.slugs : [])))]
    .filter((s) => s !== pick.slug)
    .slice(0, MAX_SIBLINGS);
  const siblings = await Promise.all(siblingSlugs.map(async (slug) => {
    const known = read.get(slug);
    if (known) return known;
    const page = await fetchMarkdown(`https://incidecoder.com/products/${slug}`).catch(() => null);
    return page ? parseProductPage(page, slug) : null;
  }));
  const kept = siblings.filter((s): s is INCIResult => !!s && !s.sourceQuoteTruncated).map((s) => ({ source: s.source, ingredients: s.ingredients }));
  return { chosen: kept.length ? { ...chosen, siblings: kept } : chosen, distinct, ambiguous: false };
}

/** Back-compat convenience: just the resolved product's INCI (no disambiguation surfaced). */
export async function fetchINCI(query: string): Promise<INCIResult | null> {
  return (await resolveINCI(query)).chosen;
}

/** The ground-truth block the model is given. `thirdParty` is true when the list is not from the brand's own page (or the owner's typed list): a free-from claim it
    seems to contradict then needs proof, never "false" (2026-12-01). `doubts` are ingredients held back as not confirmed (src/lib/list-doubts.ts): they are left out
    of the list shown and named apart, so the model neither flags them nor treats them as present. */
export function inciGroundTruthBlock(inci: INCIResult | null, opts: { thirdParty?: boolean; doubts?: ListDoubt[] } = {}): string {
  if (!inci || !inci.ingredients.length) {
    return `\n\nINGREDIENT LIST: could not be retrieved automatically. Do NOT assert which ingredients are present or absent from memory - search for the INCI, and if you still cannot confirm it, mark ingredient-dependent claims as unverified.`;
  }
  return `\n\nRETRIEVED INGREDIENT LIST for "${inci.productName}" (source: ${inci.source}). Use it as follows:
- Anti-fabrication: do NOT state the product contains an ingredient (e.g. Parfum, Alcohol) unless it appears in this list.
- "Free-from X" claim: if X is NOT in this list, the claim is SUPPORTED. Only flag a conflict if you can QUOTE X in this list.${opts.thirdParty !== false ? `
- This list was NOT read from the brand's own page; it comes from a third party (INKEE Decoder, a retailer or a database), which can hold an older or another country's formula. If the brand's free-from claim names something this list contains, set that claim's riskLevel to "medium" (needs proof), say the public list may be another formula, and do NOT call the claim false, misleading, a violation or an ASCI concern, and do NOT put it in the verdict or summary as a false claim.` : ""}
- "Contains active X" claim: FIRST map the marketing name to its INCI name, THEN check. Common maps: Pro-Vitamin B5 = Panthenol / D-Panthenol; Black Seed / Black Cumin Oil = Nigella Sativa Seed Oil; Onion = Allium Cepa; Hyaluronic Acid = Sodium Hyaluronate; Vitamin C = Ascorbic Acid or Sodium Ascorbyl Phosphate or Ethyl Ascorbic Acid; Vitamin E = Tocopherol; Vitamin B3 = Niacinamide; Aloe = Aloe Barbadensis. If the mapped ingredient is present, the claim is SUPPORTED.
- If a claimed active is genuinely absent AFTER name-mapping, mark it UNVERIFIED (could not confirm from the retrieved list), NOT contradicted and NOT "misleading". This list can be for a different size or variant, truncated, or outdated, so absence here is not proof of absence. Never accuse the brand of misleading advertising or an ASCI violation on the basis of this list alone.
- CRITICAL, absence is a RETRIEVAL limitation, not a brand failing: when a claimed active is missing from this list, do NOT lower Ingredient Safety, Transparency, Consumer Clarity or Platform Consistency for it, do NOT call it a "transparency gap" or "discrepancy", and do NOT let it drive the overall standing down. Say only that the ingredient could not be confirmed from the public list, and note that the brand may be selling a variant whose INCI is not the one retrieved. If SEVERAL headline actives are all absent at once, treat that as a sign this list may belong to a different variant entirely and say so, rather than concluding the product lacks them.
INGREDIENTS: ${withoutDoubted(inci.ingredients, opts.doubts ?? []).join(", ")}${inci.tags.length ? `\nINCIDecoder labels this product: ${inci.tags.join("; ")}.` : ""}${opts.doubts?.length ? `
NOT CONFIRMED (left out of the list above; do NOT flag these, do NOT say the product contains them, and do NOT judge any claim false because of them): ${opts.doubts.map((d) => `${d.ingredient} - ${d.detail}`).join(" | ")}` : ""}`;
}
