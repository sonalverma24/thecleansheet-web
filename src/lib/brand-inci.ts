/** Deterministic fallback for retailer/name inputs. Search discovers pages; a matching product page on a recognisable brand domain, an INKEE/INCI Decoder
 * product page, or a Nykaa product page supplies INCI. The three are searched together as equals (owner decision, 2026-10-30): every one that passes the same
 * checks is read; the brand's own page wins whenever one passes (owner rule, 2026-11-03), otherwise the most complete list wins, and the other lists are recorded so the choice is visible.
 * Other retailers' product pages (Amazon, Flipkart, Purplle, Tira, Myntra, Meesho, FOY, 1mg) supply a list only as a last resort, when none of those three gives one
 * (owner decision, 2026-11-19; src/lib/retailer-inci.ts). Ingredient databases' product pages (SkinSort, Skincarisma, CosDNA...) come just before those retailers
 * (owner rule, 2026-11-21; src/lib/database-inci.ts). */
import { fetchInciFromProductPage, fetchInciFromRenderedPage, type InciAlternative, type PageINCI } from "./inci-from-page";
import { fetchIncidecoderProduct, incidecoderProductSlug, searchDecoderProducts } from "./inci-fetch";
import { generateResilientWithMeta } from "./gemini";
import { fetchPageMarkdown } from "./scrape";
import { inciSimilarity, nameTokens, pageTitleNamesProduct, sanitizeInciList } from "./product-identity";
import { isNykaaProductUrl, readNykaaPage, searchNykaaPages } from "./nykaa-inci";
import { catalogueConfirmsPage, catalogueProductUrl } from "./brand-catalogue";
import { brandNameVariants } from "./verified-store";
import { listPlausibleFor } from "./inci-plausibility";
import { isRetailerProductUrl, readRetailerPage, retailerProductUrl, searchRetailerPages } from "./retailer-inci";
import { databaseProductUrl, isDatabaseProductUrl, readDatabasePage, searchDatabasePages } from "./database-inci";

const compact = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const SUFFIXES = new Set(["", "life", "beauty", "skincare", "skin", "cosmetics", "care", "naturals", "india", "official", "labs", "science", "wellness"]);

/** A brand's own shop when it is not on a domain named after the brand: a brand that sells under its parent company's site. Keyed by the compacted brand
 *  name, each value a bare host (no www). A reviewed list, not a guess: the `brands` table cannot supply it (16 brands, none of them these), and
 *  isBrandIngredientUrl is synchronous and also judges stored analyses (review-checks, the re-run policy), so it cannot ask a database. An entry is added only after
 *  the host is confirmed as the brand's own, and is for that brand alone: a parent company's site also sells other brands. The product page must still name the product. */
const OWN_SHOP_HOSTS = new Map<string, readonly string[]>([
  // uvdoux.com is Brinton Pharmaceuticals' own site for its UV Doux sunscreens (checked 2026-12-23: its footer names Brinton Pharmaceuticals Ltd. and it links to brintoncare.com).
  ["brinton", ["uvdoux.com"]],
  // chemistatplay.in answers 301 to innovist.com (checked 2026-11-03). innovist.com also sells Bare Anatomy, SunScoop and Anecdote, which stay unlisted.
  ["chemistatplay", ["innovist.com"]],
  // The owner's own `brands.website_url` (read 2026-11-03) for the brands whose site is not named with the brand's name alone ("thedeconstruct", "letshyphen",
  // "discoverpilgrim", "plumgoodness", "thedermaco", "dotandkey" for "Dot & Key"). Minimalist is not here: "Be Minimalist" and "Minimalist" are one brand (brandNameVariants).
  ["deconstruct", ["thedeconstruct.in"]],
  ["dotkey", ["dotandkey.com"]],
  ["hyphen", ["letshyphen.com"]],
  ["pilgrim", ["discoverpilgrim.com"]],
  ["plum", ["plumgoodness.com"]],
  // prowl.life is Prowl by Tiger Shroff's own shop (the page the re-run read, 2026-11-04); the brand's long name never matches the domain by itself.
  ["prowl", ["prowl.life"]],
  ["prowlbytigershroff", ["prowl.life"]],
  ["dermaco", ["thedermaco.com"]],
  // WishCare sells on mywishcare.com (checked 2026-11-03: its store search lists the Cellular Reset 0.1% Retinal Shot): "mywishcare" does not start with "wishcare".
  // The `brands` table has no WishCare row to read the site from.
  ["wishcare", ["mywishcare.com"]],
]);

/** A first label that names a region or the shop of the brand's own domain ("us.thebodyshop.com", "in.example.com", "shop.example.com"), not another site. */
const REGIONAL_SUBDOMAIN = /^(?:[a-z]{2}|shop|store|en|en-[a-z]{2})$/i;

/** Conservative discovery filter: unknown domain spellings stay unverified. */
export function isBrandIngredientUrl(raw: string, brand: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || u.port || u.hostname.endsWith(".local")) return false;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    // A brand's regional or shop subdomain is its own site too: The Body Shop prints its lists on us.thebodyshop.com (2026-11-21), which a two-label rule refused.
    const labels = host.split(".").filter((l, i, all) => !(i === 0 && all.length >= 3 && REGIONAL_SUBDOMAIN.test(l) && !(all.length === 3 && all[1] === "co")));
    if (!(labels.length === 2 || (labels.length === 3 && labels[1] === "co" && labels[2] === "in")) || /^\d+(\.\d+)*$/.test(host)) return false;
    if (u.pathname === "/") return false;
    const domain = compact(labels[0]);
    // Every spelling the brand is known by counts ("Minimalist" and "Be Minimalist" are one brand, and the model may give either).
    return brandNameVariants(brand).some((name) => {
      const b = compact(name);
      return b.length >= 3 && (!!OWN_SHOP_HOSTS.get(b)?.includes(host) || (domain.startsWith(b) && SUFFIXES.has(domain.slice(b.length))));
    });
  } catch { return false; }
}

/** Whether a page's title names the brand. A retailer or reference page lists every brand's products, so one whose title names the product's words but not its brand
 *  is another brand's product (a search for Bombae's "2-in-1 Heat Protectant" reached Rivona Naturals' "3 In 1 ... Heat Protectant" on Nykaa, 2026-11-12). Entities,
 *  apostrophes and "&" written as "and" do not count as a difference ("Pond&#39;s", "Dot and key"). */
export function titleNamesBrand(title: string, brand: string): boolean {
  const forms = (t: string) => { const plain = t.replace(/&#\d+;|&[a-z]+;/gi, ""); return [compact(plain), compact(plain.replace(/&/g, " and "))]; };
  const have = forms(title);
  return brandNameVariants(brand).some((name) => forms(name).some((b) => b.length >= 2 && have.some((h) => h.includes(b))));
}

/** Words that name a kind of product, not a product: a page called "Face Wash" or "Hair Oil" could be any of a brand's. */
const KIND_WORDS = new Set([
  "face", "wash", "cleanser", "serum", "cream", "gel", "lotion", "oil", "moisturizer", "moisturiser", "sunscreen", "shampoo", "conditioner", "mask", "toner", "mist", "balm",
  "scrub", "soap", "body", "hair", "skin", "lip", "eye", "hand", "foot", "sun", "care", "spray", "powder", "stick", "milk", "fluid", "set", "kit", "combo", "pack",
]);

/** A brand's own page for a product that has a short name of its own ("High & Dry"): the title rule wants three distinctive words, which a two-word name cannot have.
 *  The page counts as the product when its title, and the product's last address segment (/products/high-dry), say the same two or more words, every one of them is
 *  in the product's name, and at least one is not just a kind of product. Title and address agreeing with each other, and with the whole name, is what a generic or
 *  wrong page does not do. Only for a page on the brand's own domain; any other candidate still has to pass the title rule. */
export function shortNameOnOwnPage(source: string, titles: string[] | undefined, brand: string, productName: string): boolean {
  if (!isBrandIngredientUrl(source, brand)) return false;
  const stem = (w: string) => (w.length > 3 ? w.replace(/s$/, "") : w);
  let handle = "";
  try { handle = decodeURIComponent(new URL(source).pathname.split("/").filter(Boolean).pop() ?? "").toLowerCase().replace(/\.html?$/, ""); } catch { return false; }
  const slug = new Set([...nameTokens(handle.replace(/[-_]+/g, " "), brand)].map(stem));
  const want = new Set([...nameTokens(productName, brand)].map(stem));
  if (slug.size < 2 || ![...slug].some((w) => !KIND_WORDS.has(w)) || ![...slug].every((w) => want.has(w))) return false;
  return (titles ?? []).some((title) => {
    const have = new Set([...nameTokens(title, brand)].map(stem));
    return have.size === slug.size && [...have].every((w) => slug.has(w));
  });
}

/** The product's name as the brand's own page gives it: the page's title without the shop's name ("Super Glow Moisturizer With Niacinamide & Vitamin C | Foxtale" is
 *  "Foxtale Super Glow Moisturizer With Niacinamide & Vitamin C"), with the brand in front. Null when the page gave no title that is more than the brand. */
export function brandsOwnName(titles: string[] | undefined, brand: string): string | null {
  const bare = compact(brand);
  for (const title of titles ?? []) {
    // The shop's name is a part of its own, after "|", "–" or "—" (or a last " - "); a part that is only the brand, or a shop label ("Official Store"), is dropped.
    const isShop = (p: string) => compact(p) === bare || brandNameVariants(brand).some((v) => compact(p) === compact(v)) || /^(?:official\s+(?:store|site|website)|online\s+store|shop)$/i.test(p);
    const parts = title.split(/\s+[|–—]\s+/).map((p) => p.trim()).filter(Boolean).map((p) => {
      const tail = /\s+-\s+([^-]+)$/.exec(p);
      return tail && isShop(tail[1].trim()) ? p.slice(0, tail.index) : p;
    });
    const name = parts.filter((p) => !isShop(p))[0];
    if (!name || name.length < 3) continue;
    const titled = name.replace(/\s+/g, " ");
    return brandNameVariants(brand).some((b) => compact(titled).startsWith(compact(b))) ? titled : `${brand} ${titled}`;
  }
  return null;
}

/** Whether a list read from `url` came from a primary source: an INKEE Decoder product page, the brand's own product page, or a Nykaa product page. The checks that
 *  decide whether a stored or replacement analysis is source-backed (review-checks.ts, the re-run policy) share this one definition. Nykaa has been a source since
 *  2026-10-30 (a Nykaa list is captured at trust 3, like Decoder); the re-run policy did not know it and held every replacement whose only list came from there. */
export function isPrimaryIngredientUrl(url: string, brand: string): boolean {
  // Another retailer's product page counts too since 2026-11-19 (owner decision): the lookup takes its list only when none of the others gives one.
  // So does an ingredient database's product page since 2026-11-21 (owner rule), taken only when the brand's page, Decoder and Nykaa give no list.
  return !!incidecoderProductSlug(url) || isBrandIngredientUrl(url, brand) || isNykaaProductUrl(url) || isDatabaseProductUrl(url) || isRetailerProductUrl(url);
}

/** Firecrawl web search, URLs only (no page content, so one credit). Empty when the key is unset or the call fails. */
async function firecrawlPages(query: string): Promise<string[]> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: `${query} official ingredients`, limit: 5 }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return [];
    const data = await res.json() as { data?: { url?: string }[] };
    return (data.data ?? []).flatMap((x) => x.url ? [x.url] : []);
  } catch { return []; }
}

/** A web search that keeps each result's title, for reading what retailers call the product. Firecrawl, one credit; empty when the key is unset or the call fails. */
async function firecrawlTitles(query: string): Promise<SearchTitle[]> {
  const key = process.env.FIRECRAWL_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query, limit: 10 }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return [];
    const data = await res.json() as { data?: { url?: string; title?: string }[] };
    return (data.data ?? []).flatMap((x) => x.url && x.title ? [{ url: x.url, title: x.title }] : []);
  } catch { return []; }
}

export interface SearchTitle { url: string; title: string }

/** Words in a retailer's title that say nothing about which product it is: shop names, pack sizes, who it is for, "free from" lines, sun-filter labels and generic
    marketing. "Extract" is here too: nearly every list has one, so it cannot tell two products apart. */
const TITLE_NOISE = new Set([
  "nykaa", "amazon", "flipkart", "purplle", "myntra", "tira", "1mg", "pharmeasy", "apollo", "pharmacy", "blinkit", "zepto", "instamart", "swiggy", "bigbasket", "jiomart",
  "meesho", "desertcart", "netmed", "otc", "buy", "online", "price", "india", "best", "offer", "shop", "store", "official", "review", "rating", "deal", "sale", "brand",
  "gm", "gram", "ml", "pack", "each", "combo", "piece", "pc", "pcs", "tube", "bottle", "count", "size", "mini", "travel", "value",
  "women", "men", "unisex", "girl", "boy", "adult", "kid", "all", "type", "every", "day", "use",
  "free", "paraben", "sulphate", "sulfate", "silicone", "cruelty", "toxin", "dermatologically", "tested", "clinically", "proven",
  "uva", "uvb", "broad", "spectrum", "protection", "protect", "blue", "light", "lightweight", "non", "sticky", "greasy", "oily", "dry", "normal", "combination",
  "extract", "natural", "formula", "instant", "long", "lasting", "hour", "hours", "result",
]);

const stemWord = (w: string) => (w.length > 3 ? w.replace(/s$/, "") : w);

/** Words that name what kind of product it is or who it is for, stemmed as stemWord does. A Decoder entry found by retailers' words may not add one of these. */
const FORM_OR_AUDIENCE = new Set([
  "spray", "mist", "stick", "gel", "cream", "creme", "lotion", "fluid", "serum", "balm", "powder", "foam", "mousse", "milk", "essence", "toner", "mask", "wash",
  "cleanser", "scrub", "ampoule", "drop", "tint", "tinted", "kid", "kids", "baby", "babie", "pediatric", "paediatric", "children", "child", "junior", "men",
].map(stemWord));

/** The forms and audiences a name gives, spelt one way ("creme" is "cream", "wash" is "cleanser"). */
const formsOf = (text: string, brand: string): Set<string> => new Set([...nameTokens(text, brand)].map(stemWord).filter((w) => FORM_OR_AUDIENCE.has(w)).map((w) => (w === "creme" ? "cream" : w === "wash" ? "cleanser" : w)));

/** The site a page is on, so several pages of one shop count once ("www.1mg.com" and "csc.1mg.com" are one shop). */
function siteOf(url: string): string {
  try {
    const labels = new URL(url).hostname.toLowerCase().split(".");
    return labels.slice(labels.length >= 3 && labels[labels.length - 2] === "co" ? -3 : -2).join(".");
  } catch { return ""; }
}

/** Words that retailers' titles for this product carry and its name lacks: Nykaa and 1mg call Lacto Calamine's "Sunscreen SPF 50 PA+++ For Oily Skin" the one
    "With Kaolin Clay & Lemon Extracts", which is how INKEE Decoder names it. A title counts only when it names the brand and at least 60% of the product's own words, so a
    page about another of the brand's products adds nothing; a word counts only when titles on two or more sites carry it, so one shop's wording is not enough.
    `words` is every such word, for judging a Decoder entry's name; `distinctive` leaves out the ones that say nothing about which product it is (TITLE_NOISE), and is
    what Decoder is searched with. Best supported first. */
export function retailerWords(results: SearchTitle[], brand: string, query: string): { words: string[]; distinctive: string[] } {
  const own = new Set([...nameTokens(query, brand)].map(stemWord));
  if (!own.size) return { words: [], distinctive: [] };
  const sites = new Map<string, Set<string>>();
  for (const r of results) {
    if (!titleNamesBrand(r.title, brand)) continue;
    const words = [...nameTokens(r.title, brand)].map(stemWord);
    if ([...own].filter((w) => words.includes(w)).length / own.size < 0.6) continue;
    const site = siteOf(r.url);
    for (const w of words) {
      if (own.has(w) || w.length < 3 || /\d/.test(w)) continue;
      (sites.get(w) ?? sites.set(w, new Set()).get(w)!).add(site);
    }
  }
  const words = [...sites].filter(([, s]) => s.size >= 2).sort((a, b) => b[1].size - a[1].size).map(([w]) => w);
  return { words, distinctive: words.filter((w) => !TITLE_NOISE.has(w)) };
}

/** How many of the words a Decoder entry's name has beyond ours (and the retailers give) its own list holds as a whole word: "Kaolin Clay With Lemon Extracts" lists
    Kaolin. A name that promises an ingredient its list holds is the better-supported page when two names fit the retailers' words equally. */
export function namedWordsInList(entryName: string, brand: string, words: string[], ingredients: string[]): number {
  const promised = [...nameTokens(entryName, brand)].map(stemWord).filter((w) => words.includes(w));
  const listWords = new Set(ingredients.flatMap((i) => i.toLowerCase().match(/[a-z0-9]+/g) ?? []).map(stemWord));
  return promised.filter((w) => listWords.has(w)).length;
}

/** Where candidate pages come from. Firecrawl first. Google's Custom Search API is next, but it answers 403 for this project
 *  (it has no access to the API), so it is a fallback that works only if access is restored. */
export async function searchBrandPages(query: string): Promise<string[]> {
  const found = await firecrawlPages(query);
  if (found.length) return found;
  const key = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;
  if (key && cx) {
    try {
      const params = new URLSearchParams({ key, cx, q: `${query} official ingredients`, num: "5" });
      const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json() as { items?: { link?: string }[] };
        const links = (data.items ?? []).flatMap((x) => x.link ? [x.link] : []);
        if (links.length) return links;
      }
    } catch { /* Try the public search reader next. */ }
  }
  const page = await fetchPageMarkdown(`https://www.google.com/search?q=${encodeURIComponent(`${query} official ingredients`)}`, 20000);
  return [...(page ?? "").matchAll(/\]\((https:\/\/[^\s)]+)\)/g)].map((m) => m[1]);
}

export interface Dependencies {
  search: (query: string) => Promise<string[]>;
  read: (url: string) => Promise<PageINCI | null>;
  /** A Decoder product page that a search surfaced. Optional so a caller can supply only search and read. */
  readDecoder?: (url: string) => Promise<PageINCI | null>;
  /** Candidate page URLs from a web-grounded model, asked only when nothing found so far gave a list. */
  askModel?: (query: string) => Promise<string[]>;
  /** Nykaa product pages for the query, and a reader for one (the page is rendered and its Ingredients tab opened). Optional: without them Nykaa is not consulted. */
  searchNykaa?: (query: string) => Promise<string[]>;
  readNykaa?: (url: string) => Promise<PageINCI | null>;
  /** Whether the brand's own catalogue shows this page to be the product asked for, when the page's title does not say so (a brand that gives its product a name of its own).
   *  Optional: without it only the title check applies. See src/lib/brand-catalogue.ts. */
  confirmInBrandCatalogue?: (pageUrl: string, brand: string, query: string) => Promise<boolean>;
  /** A brand page read in a browser with its "Ingredients" tab clicked open, for a page whose plain read found no list. Optional: without it a list behind a click is not seen. */
  readRendered?: (url: string) => Promise<PageINCI | null>;
  /** The product's page found in the brand's own catalogue, from any page of the brand's site, when the catalogue has exactly one product that is clearly this one.
   *  Optional. See src/lib/brand-catalogue.ts. */
  findInCatalogue?: (siteUrl: string, brand: string, query: string) => Promise<string | null>;
  /** Web results with their titles, read for the words retailers use for the product (see `retailerWords`), and a Decoder search that lists product names.
      Optional: without both, a Decoder page named differently from the product is not looked for. */
  searchTitles?: (query: string) => Promise<SearchTitle[]>;
  searchDecoder?: (query: string) => Promise<{ name: string; url: string }[]>;
  /** Other retailers' product pages (Amazon, Flipkart, Purplle, Tira, Myntra, Meesho, FOY, 1mg) for the query, and a reader for one (src/lib/retailer-inci.ts). A list
      from them is used only when no brand page, Decoder or Nykaa list passes (owner decision, 2026-11-19). Optional: without them no other retailer is consulted. */
  searchRetailers?: (query: string) => Promise<string[]>;
  readRetailer?: (url: string, mayRender: boolean) => Promise<PageINCI | null>;
  /** Ingredient databases' product pages (SkinSort, Skincarisma, CosDNA...) for the query, and a reader for one (src/lib/database-inci.ts). A list from them is used
      only when no brand page, Decoder or Nykaa list passes, and ahead of another retailer's (owner rule, 2026-11-21). Optional: without them no database is consulted. */
  searchDatabases?: (query: string) => Promise<string[]>;
  readDatabase?: (url: string, mayRender: boolean) => Promise<PageINCI | null>;
}

/** Read a Decoder product page with the parser the engine already uses. A quote that was cut short is refused:
 *  this path does not carry the truncation flag on, so a partial list must not look complete. */
async function readDecoderPage(url: string): Promise<PageINCI | null> {
  const page = await fetchIncidecoderProduct(url);
  if (page.status !== "ok" || page.result.sourceQuoteTruncated || !page.result.sourceQuote?.trim()) return null;
  const r = page.result;
  return { ingredients: r.ingredients, source: r.source, quote: r.sourceQuote, pageTitles: [r.productName, ...(r.pageTitle ? [r.pageTitle] : [])], siteName: "INKEE Decoder", trust: 3, origin: "decoder" };
}

/** The only thing the model is asked for is where a page is. The list is never taken from the model: the code fetches the page and reads
 *  it, and a URL is used only if it is on a brand's own domain or is a Decoder product page, and the page names the product. */
export const PAGE_FINDER_SYSTEM_PROMPT = [
  "You locate one web page for a skincare or beauty product. Use Google Search and read the results.",
  'Reply with ONLY a JSON object: {"url": "https://..."} or {"url": null}.',
  "The URL must be a page that appeared in your search results, and must be either (a) this product's own page on the brand's official website, or (b) this product's page on inkeedecoder.com (formerly incidecoder.com).",
  "It must NOT be a retailer, marketplace, quick-commerce, blog, review, news or social page.",
  "Never write a URL from memory and never guess one from the brand's URL pattern. If the search did not return the page, answer {\"url\": null}.",
  "Return only the page URL. Do not write an ingredient list or any other text.",
].join("\n");

const GROUNDING_REDIRECT = /^https:\/\/vertexaisearch\.cloud\.google\.com\/grounding-api-redirect\//;

/** The search tool shows the model its results as Google redirect links, so that is what it answers with. Follow one by hand (never
 *  anything else), at most three hops, to the page it points to. A link the search did not issue does not resolve. */
async function resolveSearchRedirect(raw: string): Promise<string | null> {
  let current = raw;
  for (let hop = 0; hop < 3 && GROUNDING_REDIRECT.test(current); hop++) {
    const res = await fetch(current, { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const next = res.headers.get("location");
    if (!next) return null;
    current = new URL(next, current).href;
  }
  return GROUNDING_REDIRECT.test(current) ? null : current;
}

/** Ask a web-grounded model where the product's own page is. Returns at most one https URL, and only when the call really searched
 *  (no grounding means it may have answered from memory). The URL is only a lead: the page behind it still has to be a brand page or
 *  a Decoder page, name the product and carry a list with its quote before anything is taken from it. */
export async function askModelForProductPage(query: string): Promise<string[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const gen = await Promise.race([
      generateResilientWithMeta(PAGE_FINDER_SYSTEM_PROMPT, `Find the page for this product: ${query}`),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 30000); }),
    ]);
    if (!gen?.groundingMetadata) return [];
    const json = /\{[\s\S]*\}/.exec(gen.text)?.[0];
    const raw = json ? (JSON.parse(json) as { url?: unknown }).url : null;
    if (typeof raw !== "string" || raw.length > 2000) return [];
    const given = new URL(raw.trim());
    if (given.protocol !== "https:") return [];
    const real = GROUNDING_REDIRECT.test(given.href) ? await resolveSearchRedirect(given.href) : given.href;
    if (!real) return [];
    const page = new URL(real);
    return page.protocol === "https:" ? [page.href] : [];
  } catch { return []; }
  finally { if (timer) clearTimeout(timer); }
}

/** What the engine uses when it passes nothing: Firecrawl and Google search, Decoder pages, brand pages, Nykaa pages, then the grounded model. */
export const defaultBrandInciDeps: Dependencies = { search: searchBrandPages, read: fetchInciFromProductPage, readDecoder: readDecoderPage, askModel: askModelForProductPage, searchNykaa: searchNykaaPages, readNykaa: readNykaaPage, confirmInBrandCatalogue: catalogueConfirmsPage, readRendered: (url) => fetchInciFromRenderedPage(url), findInCatalogue: catalogueProductUrl, searchTitles: firecrawlTitles, searchDecoder: (q) => searchDecoderProducts(q), searchRetailers: searchRetailerPages, readRetailer: (url, mayRender) => readRetailerPage(url, mayRender), searchDatabases: searchDatabasePages, readDatabase: (url, mayRender) => readDatabasePage(url, mayRender) };

/** Wrap a lookup's dependencies so every URL it was shown (search results and the model's proposals) is remembered in `seen`.
 *  A search typed as a name can only guess the brand from the first word the shopper wrote, and a brand page such as
 *  juicychemistry.com fails the brand check for "Juicy". Once the brand is known the same URLs can be judged again with
 *  `withKnownCandidates`, at no extra search or model cost. */
export function recordCandidates(deps: Dependencies): { deps: Dependencies; seen: Set<string> } {
  const seen = new Set<string>();
  const note = (urls: string[]) => { for (const u of urls) seen.add(u); return urls; };
  return {
    seen,
    deps: {
      ...deps,
      search: async (q) => note(await deps.search(q)),
      askModel: deps.askModel ? async (q) => note(await deps.askModel!(q)) : undefined,
      searchNykaa: deps.searchNykaa ? async (q) => note(await deps.searchNykaa!(q)) : undefined,
      searchRetailers: deps.searchRetailers ? async (q) => note(await deps.searchRetailers!(q)) : undefined,
      searchDatabases: deps.searchDatabases ? async (q) => note(await deps.searchDatabases!(q)) : undefined,
    },
  };
}

/** `deps` that also offers the URLs an earlier lookup was shown, ahead of whatever its own search returns. Every candidate
 *  still has to pass the same brand-domain, product-title, captured-quote and list checks. */
export function withKnownCandidates(deps: Dependencies, known: Iterable<string>): Dependencies {
  const urls = [...known];
  return { ...deps, search: async (q) => [...urls, ...(await deps.search(q).catch(() => [] as string[]))] };
}

interface Read { page: PageINCI; supplied: boolean; /** The Decoder page the engine resolved by name: the product's name and picture come from it. */ anchor?: boolean }

/** The longest each kind of read may take. A Nykaa page is rendered in a browser (15 to 40 s, and now and then more), so it is capped: a read that overruns counts as
    no list from that source, and the others' lists are used, instead of the whole lookup waiting on it. */
export const READ_CAP_MS = { decoder: 15_000, "brand-page": 20_000, nykaa: 30_000, database: 25_000, retailer: 30_000 } as const;
/** Database pages that may be rendered (a paid call) when the plain read found no list, a lookup. Skincarisma resets a plain reader's connection. */
const MAX_DATABASE_RENDERS = 1;
/** Retailer pages that may be rendered (a paid call) when the plain read found no list, a lookup. Flipkart, Myntra and Meesho send a plain reader an empty page. */
const MAX_RETAILER_RENDERS = 1;
/** A brand page whose plain read found no list may then be rendered with its tab opened, at most this many a lookup (each render is a paid call). A render takes 15 to
    20 s, so it starts only while this much of the lookup's time is left (the engine stops waiting for the whole lookup at 40 s, and a lookup that overruns loses every
    list it found, Nykaa's included); it may use the time left up to RENDER_BUDGET_MS from the lookup's start. */
const MAX_RENDERED = 2;
const RENDER_MIN_MS = 14_000;
const RENDER_BUDGET_MS = 36_000;
/** When a database or retailer list is already in hand, the lookup returns by this long after it started, so it ends inside the engine's 40 s wait. */
const LOOKUP_BUDGET_MS = 36_000;
/** The most the retailer-words Decoder look may take: one web search, then Decoder searches and page reads side by side. */
const RETAILER_WORDS_CAP_MS = 30_000;
/** The most the brand-catalogue identity check may take (it reads one to three pages of the store's product feed). */
const CATALOGUE_CAP_MS = 15_000;
const within = <T>(work: Promise<T>, ms: number): Promise<T | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([work.catch(() => null), new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); })]).finally(() => clearTimeout(timer));
};

/** The list as components: a premix printed "A (And) B" is two ingredients, as INKEE Decoder lists it. Counting and comparing components keeps a source that joins a
    premix from looking shorter, or different, than one that splits it. */
const components = (page: PageINCI): string[] =>
  sanitizeInciList(page.ingredients).list.flatMap((item) => item.split(/\s*\(\s*and\s*\)\s*/i)).map((c) => c.trim()).filter(Boolean);
const listCount = (page: PageINCI): number => new Set(components(page).map((c) => c.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, ""))).size;
/** Two lists this alike are the same formula written two ways; only a list below this is recorded as a different one. */
const SAME_FORMULA = 0.85;

/** Find the product's ingredient list. Decoder pages, the brand's own pages and Nykaa product pages (the pasted one, and what search finds) are read together;
    each must name the product, carry a captured quote and be an ingredient list. The brand's own page wins whenever one passes; otherwise the most complete list wins; a tie goes to the better-captured source (a brand's
    page over Decoder or Nykaa), then to the page the shopper pasted; lists that are the same formula are decided by capture and the pasted page, not by length.
    Sources whose list is a different formula are recorded on the winner as `alternatives`.
    `known` holds a list already found elsewhere (the Decoder page the engine resolved by name), which competes on the same terms. */
export async function findBrandInci(query: string, brand: string, suppliedUrl?: string, deps: Dependencies = defaultBrandInciDeps, known: PageINCI[] = []): Promise<PageINCI | null> {
  const tried = new Set<string>();
  const readDecoder = deps.readDecoder ?? readDecoderPage;
  // A list must also be possible for this product (owner rule, 2026-11-04: a list that is not is held grey, never written): a water-based product's list holds water.
  const listOk = (page: PageINCI | null): page is PageINCI => !!page?.quote?.trim() && sanitizeInciList(page.ingredients).ok && listPlausibleFor(page.ingredients, query).ok;
  const usable = (page: PageINCI | null): page is PageINCI =>
    listOk(page) && (!!page.pageTitles?.some((title) => pageTitleNamesProduct(title, brand, query)) || shortNameOnOwnPage(page.source, page.pageTitles, brand, query));

  // A brand page whose plain read found no list is opened in a browser with its "Ingredients" tab clicked, when its address names the product (two or more of the
  // product's words in its last segment, so another product of the brand found by the same search is not rendered for nothing), at most MAX_RENDERED a lookup.
  let renders = 0;
  const startedAt = Date.now();
  const deadline = startedAt + RENDER_BUDGET_MS;
  const wantWords = nameTokens(query, brand);
  // How many of the product's words the address's last segment carries.
  const addressWords = (url: string): number => {
    try {
      const last = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "").replace(/\.html?$/i, "").replace(/[-_]+/g, " ");
      return [...nameTokens(last, brand)].filter((w) => wantWords.has(w)).length;
    } catch { return 0; }
  };
  const addressNamesProduct = (url: string): boolean => addressWords(url) >= 2;
  const readBrandPage = async (url: string, rendered = addressNamesProduct(url)): Promise<PageINCI | null> => {
    const plain = await within(deps.read(url), READ_CAP_MS["brand-page"]);
    const left = deadline - Date.now();
    if (plain || !deps.readRendered || !rendered || renders >= MAX_RENDERED || left < RENDER_MIN_MS) return plain;
    renders++;
    return within(deps.readRendered(url), left);
  };

  // Lists from other retailers' product pages, held apart: they are used only when no other source gives a list (owner decision, 2026-11-19), and never recorded as
  // alternatives to a list that won, so a product with a brand, Decoder or Nykaa list is analysed exactly as before.
  const retailerReads: Read[] = [];
  let retailerRenders = 0;
  const readRetailer = async (url: string): Promise<PageINCI | null> => {
    const mayRender = retailerRenders < MAX_RETAILER_RENDERS;
    if (mayRender) retailerRenders++;
    return within(deps.readRetailer!(url, mayRender), READ_CAP_MS.retailer);
  };
  // Lists from ingredient databases' product pages, held apart the same way: used only when the brand's page, Decoder and Nykaa give none, and before another
  // retailer's (owner rule, 2026-11-21).
  const databaseReads: Read[] = [];
  let databaseRenders = 0;
  const readDatabase = async (url: string): Promise<PageINCI | null> => {
    const mayRender = databaseRenders < MAX_DATABASE_RENDERS;
    if (mayRender) databaseRenders++;
    return within(deps.readDatabase!(url, mayRender), READ_CAP_MS.database);
  };

  const readAll = async (candidates: string[]): Promise<Read[]> => {
    const asRetailer = (u: string) => { try { return isRetailerProductUrl(u) ? retailerProductUrl(u) : isDatabaseProductUrl(u) ? databaseProductUrl(u) : u; } catch { return u; } };
    const fresh = [...new Set(candidates.map(asRetailer))].filter((u) => !tried.has(u));
    const decoderUrls = fresh.filter((u) => incidecoderProductSlug(u)).slice(0, 2);
    // The brand's addresses that name more of the product's words are read first: a search for The Body Shop's hand cream returned its body butter and a gift set
    // ahead of the hand cream's own page, which a first-three cut left unread (2026-11-21). A tie keeps the search's order.
    const brandUrls = fresh.filter((u) => isBrandIngredientUrl(u, brand)).map((u, i) => ({ u, i, w: addressWords(u) })).sort((a, b) => b.w - a.w || a.i - b.i).slice(0, 3).map((x) => x.u);
    const nykaaUrls = deps.readNykaa ? fresh.filter(isNykaaProductUrl).slice(0, 2) : [];
    const databaseUrls = deps.readDatabase ? fresh.filter(isDatabaseProductUrl).slice(0, 2) : [];
    const retailerUrls = deps.readRetailer ? fresh.filter(isRetailerProductUrl).slice(0, 2) : [];
    for (const u of [...decoderUrls, ...brandUrls, ...nykaaUrls, ...databaseUrls, ...retailerUrls]) tried.add(u);
    const reads = await Promise.all([
      ...decoderUrls.map(async (url) => ({ url, page: await within(readDecoder(url), READ_CAP_MS.decoder), origin: "decoder" as const })),
      ...brandUrls.map(async (url) => ({ url, page: await readBrandPage(url), origin: "brand-page" as const })),
      ...nykaaUrls.map(async (url) => ({ url, page: await within(deps.readNykaa!(url), READ_CAP_MS.nykaa), origin: "nykaa" as const })),
      ...databaseUrls.map(async (url) => ({ url, page: await readDatabase(url), origin: "database" as const })),
      ...retailerUrls.map(async (url) => ({ url, page: await readRetailer(url), origin: "retailer" as const })),
    ]);
    const kept = await Promise.all(reads.map(async (r): Promise<Read[]> => {
      // A brand's own page whose title does not name the product is still taken when the brand's catalogue shows it is the one product that is clearly this one.
      // That page then names the product as the brand does (owner rule, 2026-11-12: take the brand's name), so it is marked `identity: "brand-catalogue"`.
      // A Decoder or Nykaa page must also name the brand in its title; the brand's own site is the brand already.
      const titled = usable(r.page) && (r.origin === "brand-page" || !!r.page.pageTitles?.some((t) => titleNamesBrand(t, brand)));
      const catalogued = !titled && r.origin === "brand-page" && listOk(r.page) && !!deps.confirmInBrandCatalogue && (await within(deps.confirmInBrandCatalogue(r.url, brand, query), CATALOGUE_CAP_MS)) === true;
      return (titled || catalogued) && r.page
        ? [{ page: { ...r.page, origin: r.page.origin ?? r.origin, trust: r.page.trust ?? (r.origin === "brand-page" ? 4 as const : 3 as const), ...(catalogued ? { identity: "brand-catalogue" as const } : {}) }, supplied: r.url === suppliedUrl }]
        : [];
    }));
    const all = kept.flat();
    retailerReads.push(...all.filter((r) => r.page.origin === "retailer"));
    databaseReads.push(...all.filter((r) => r.page.origin === "database"));
    return all.filter((r) => r.page.origin !== "retailer" && r.page.origin !== "database");
  };

  const choose = (all: Read[]): PageINCI | null => {
    const reads = sameProduct(all);
    if (!reads.length) return null;
    // The brand's own page wins whenever one passes the checks (owner rule, 2026-11-03: "the brand's page must be the winner at all times"): the brand states what is in its
    // product now, while another source can be an older formula or another version (INKEE Decoder's list for Be Minimalist's SPF 50 has Retinol that the brand's page does not).
    // Among the brand's own pages, and when there is none among all the sources, the most complete list wins; a tie goes to the better-captured source, then to the page the shopper pasted...
    const own = reads.filter((r) => r.page.origin === "brand-page");
    // Without a brand page, a list we have reason to doubt (another INKEE entry for the product disagrees with it, or the brand says the product is free of
    // something it lists) loses to any list that is not doubted: the 2020 INKEE list for Simple Hydrating Light Moisturizer, with parabens the other entries do not
    // have, was the longest list and so won (2026-12-01).
    const settled = reads.filter((r) => !r.page.contested);
    const pool = own.length ? own : settled.length ? settled : reads;
    const top = [...pool].sort((a, b) => listCount(b.page) - listCount(a.page) || (b.page.trust ?? 3) - (a.page.trust ?? 3) || Number(b.supplied) - Number(a.supplied))[0];
    // ...but lists that are the same formula written two ways are one candidate, and length does not choose between them: a source that splits a premix, or a parser that cuts a name
    // into pieces, would win on count alone. Capture decides, then the pasted page (INKEE Decoder's 24 entries for Aqualogica include "*xylitylglucoside" and a stray "Crosspolymer";
    // Nykaa's 19 are the same formula, clean). A source outside the pool never wins, but a list of it that differs is recorded as an alternative.
    const same = reads.filter((r) => r === top || inciSimilarity(components(r.page), components(top.page)) >= SAME_FORMULA);
    const best = [...same].filter((r) => pool.includes(r)).sort((a, b) => (b.page.trust ?? 3) - (a.page.trust ?? 3) || Number(b.supplied) - Number(a.supplied) || listCount(b.page) - listCount(a.page))[0];
    const alternatives: InciAlternative[] = reads
      .filter((r) => !same.includes(r))
      .map((r) => ({ source: r.page.source, origin: r.page.origin ?? "decoder", count: listCount(r.page) }));
    return alternatives.length ? { ...best.page, alternatives } : best.page;
  };

  /* A page of another product of the brand is not "a different version of this formula". A search for "minimalist salicylic acid" resolved to Be Minimalist's
     serum on INKEE Decoder ("Salicylic Acid"), and its Nykaa search found the brand's "Salicylic Acid + LHA 2% Cleanser", whose title passes the name rule
     (both of the search's words are in it). The cleanser's list was longer, so it won: the page showed the serum's name and picture over the cleanser's list,
     claims and price, and the serum's list was recorded as another version (2026-12-09). A page whose title names a form or an audience that neither the search
     nor the anchor names ("Cleanser"), and whose list is a different formula from every page that does fit, is another product: it is left out, and is not
     recorded as an alternative. When no page fits, nothing is left out. */
  function sameProduct(reads: Read[]): Read[] {
    const want = formsOf(query, brand);
    for (const r of reads) if (r.anchor) for (const t of r.page.pageTitles ?? []) for (const f of formsOf(t, brand)) want.add(f);
    const extra = (r: Read): boolean => !r.anchor && (r.page.pageTitles ?? []).some((t) => [...formsOf(t, brand)].some((f) => !want.has(f)));
    const fitting = reads.filter((r) => !extra(r));
    if (!fitting.length || fitting.length === reads.length) return reads;
    return reads.filter((r) => !extra(r) || fitting.some((f) => inciSimilarity(components(r.page), components(f.page)) >= SAME_FORMULA));
  }

  const knownReads: Read[] = known.filter((k) => !!k.quote?.trim() && sanitizeInciList(k.ingredients).ok && listPlausibleFor(k.ingredients, query).ok).map((page) => ({ page, supplied: false, anchor: true }));
  for (const k of known) tried.add(k.source);

  let discovered: string[] = [];
  try {
    const [general, nykaa, retailers, databases] = await Promise.all([
      deps.search(query).catch(() => [] as string[]),
      deps.searchNykaa ? deps.searchNykaa(query).catch(() => [] as string[]) : Promise.resolve([] as string[]),
      deps.searchRetailers && deps.readRetailer ? deps.searchRetailers(query).catch(() => [] as string[]) : Promise.resolve([] as string[]),
      deps.searchDatabases && deps.readDatabase ? deps.searchDatabases(query).catch(() => [] as string[]) : Promise.resolve([] as string[]),
    ]);
    discovered = [...general, ...nykaa, ...databases, ...retailers];
  } catch { /* No source is safer than a failed analysis. */ }
  const first = [...(suppliedUrl ? [suppliedUrl] : []), ...discovered];
  const found = choose([...knownReads, ...(await readAll(first))]);
  if (found) return found;

  // No list yet, but the search reached the brand's own site: the brand's catalogue may hold the product under a name of its own (a retailer's "Brightening
  // Moisturiser with Vitamin C & Niacinamide" is the brand's "Super Glow Moisturizer"), which no search for the retailer's name finds. When the catalogue has exactly
  // one product that is clearly this one, its page is read; the catalogue is what identifies it, so the brand's name is used (`identity: "brand-catalogue"`).
  const fromCatalogue = await readFromCatalogue(first);
  if (fromCatalogue) return choose([...knownReads, fromCatalogue]);
  // The last resorts, used only after every other look below has found nothing: a list on an ingredient database's product page, then one printed on another
  // retailer's product page.
  const lastResort = (found: PageINCI | null): PageINCI | null => found ?? choose(databaseReads) ?? choose(retailerReads);

  // Nothing found so far gave a list. Two last looks run side by side, so neither adds to the other's time: the web-grounded model is asked where the page is (that
  // page is then read by code), and a Decoder page named with the words retailers use for the product is looked for (`decoderByRetailerWords`).
  const lastLooks = Promise.all([
    deps.askModel ? deps.askModel(query).then(readAll).catch(() => [] as Read[]) : Promise.resolve([] as Read[]), // the model is a last resort, never a reason to fail
    within(decoderByRetailerWords(), RETAILER_WORDS_CAP_MS),
  ]);
  // With a database or retailer list already in hand, the last looks may take only what is left of the lookup's time: the engine stops waiting at 40 s and a lookup
  // that overruns loses every list it found (Fixderma's SkinSort list came back at 34 to 47 s, 2026-11-21). Without one, they take as long as before.
  const holding = databaseReads.length > 0 || retailerReads.length > 0;
  const looked = holding ? await within(lastLooks, Math.max(0, startedAt + LOOKUP_BUDGET_MS - Date.now())) : await lastLooks;
  const [asked, byRetailers] = looked ?? [[] as Read[], null];
  return lastResort(choose([...asked, ...(byRetailers ? [byRetailers] : [])]));

  /** A Decoder page whose name has words ours lacks ("Lacto Calamine SPF 50 PA++ (Kaolin Clay With Lemon Extracts)" for "Lacto Calamine Sunscreen SPF 50 PA+++ For
      Oily Skin"). Decoder's search wants every word it is given, so our name finds nothing, and the page's name fails the title rule against ours. Retailers' titles
      for the product carry the missing words (`retailerWords`); Decoder is searched with the brand and each of them, and an entry is taken only when its name passes
      the same title rule against our name with those words added, so every word of it is ours or a retailer's: an entry with a word nobody gave ("Dewy") is another
      variant. Two entries that both pass are told apart by the words their names promise and their lists hold; a tie gives nothing. */
  async function decoderByRetailerWords(): Promise<Read | null> {
    if (!deps.searchTitles || !deps.searchDecoder) return null;
    const { words, distinctive } = retailerWords(await deps.searchTitles(query).catch(() => [] as SearchTitle[]), brand, query);
    if (!distinctive.length) return null;
    const enriched = `${query} ${words.join(" ")}`;
    const ownWords = new Set([...nameTokens(query, brand)].map(stemWord));
    const searches = await Promise.all(distinctive.slice(0, 4).map((w) => within(deps.searchDecoder!(`${brand} ${w}`), READ_CAP_MS.decoder)));
    const entries = [...new Map(searches.flatMap((s) => s ?? []).map((e) => [e.url, e])).values()].filter((e) => {
      const name = [...nameTokens(e.name, brand)].map(stemWord);
      // A form or an audience our own name does not give is another product, whatever the retailers' titles say: for La Roche-Posay's UVMUNE400 fluid, read from an
      // Amazon address that named the brand "Roche", this took the brand's "Dermo-pediatrics Invisible Spray" (2026-11-27). A wrong list is worse than none.
      return !tried.has(e.url) && titleNamesBrand(e.name, brand) && name.some((w) => distinctive.includes(w)) && name.some((w) => ownWords.has(w))
        && name.every((w) => !FORM_OR_AUDIENCE.has(w) || ownWords.has(w))
        && pageTitleNamesProduct(e.name, brand, enriched);
    }).slice(0, 3);
    for (const e of entries) tried.add(e.url);
    const reads = (await Promise.all(entries.map(async (e) => ({ e, page: await within(readDecoder(e.url), READ_CAP_MS.decoder) }))))
      .filter((r): r is { e: { name: string; url: string }; page: PageINCI } => listOk(r.page));
    if (!reads.length) return null;
    const scored = reads.map((r) => ({ ...r, score: namedWordsInList(r.e.name, brand, distinctive, r.page.ingredients) })).sort((a, b) => b.score - a.score);
    if (scored.length > 1 && scored[0].score === scored[1].score) return null;
    const top = scored[0];
    return { page: { ...top.page, origin: "decoder", trust: top.page.trust ?? 3, identity: "retailer-titles" }, supplied: false };
  }

  async function readFromCatalogue(urls: string[]): Promise<Read | null> {
    if (!deps.findInCatalogue) return null;
    const sites = [...new Map(urls.filter((u) => isBrandIngredientUrl(u, brand)).map((u) => [new URL(u).origin, u])).values()].slice(0, 2);
    for (const site of sites) {
      const url = await within(deps.findInCatalogue(site, brand, query), CATALOGUE_CAP_MS);
      if (!url || tried.has(url) || !isBrandIngredientUrl(url, brand)) continue;
      tried.add(url);
      const page = await readBrandPage(url, true);
      if (listOk(page)) return { page: { ...page, origin: "brand-page", trust: page.trust ?? 4, identity: "brand-catalogue" }, supplied: false };
    }
    return null;
  }
}
