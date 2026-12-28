/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Page-level INCI extractor
   INCIDecoder is the preferred INCI source, but most Indian brands
   (and any product launched in the last few weeks) are not on it. Their
   full ingredient list, however, is usually printed on the brand's own
   PDP — inside a "Product Ingredients" / "Full Ingredient List" accordion.
   The keyless Jina reader collapses those accordions and drops the list,
   so a review of such a product would report "INCI not available" even
   though it is plainly on the website.

   This module reads the product page's RAW HTML (accordions and all) and
   deterministically parses the INCI out of it — no model, no fabrication,
   just the comma-separated list the brand published. It is the fallback
   the review engine uses whenever INCIDecoder cannot resolve the product.

   Some storefronts draw the full list in a popup from the page's own data (a
   Next.js flight chunk, __NEXT_DATA__, a Shopify product blob) and print only
   the key ingredients in the markup. That data is in the same response, inside
   a <script>, so it is read too (extractEmbeddedInci), under tighter rules.
──────────────────────────────────────────────────────────────── */

import { fetchPageMarkdown, fetchRenderedPage, type RenderAction } from "@/lib/scrape";
import { lookupIngredient } from "@/lib/ingredient-db";
import { normaliseIngredient } from "@/lib/inci-normalise";

export interface PageINCI {
  ingredients: string[];
  source: string; // the URL the list was read from
  /** The raw text span the accepted list was read from (whitespace collapsed). A quote
      proves the text was captured as stated, not that the formula is true or current. */
  quote?: string;
  /** The page's own titles (title tag, og:title, first heading), best first. Kept so a
      later re-anchor can check the page names the product the review is about. */
  pageTitles?: string[];
  /** The page's og:site_name, when it states one. */
  siteName?: string | null;
  /** How reliably the text was captured (see CaptureTrust): 4 a brand's own page, 3 INKEE Decoder, a Nykaa product page, an ingredient database's product page or another retailer's product page read by code. */
  trust?: 3 | 4;
  /** Which kind of source the list came from. */
  origin?: InciOrigin;
  /** Other sources read for the same product whose list differs from this one, so a choice between sources is never silent. */
  alternatives?: InciAlternative[];
  /** How the page was known to be this product when its title did not say so: the brand's own catalogue has exactly one product that is clearly this one, and
      this is its page. The product then takes the brand's own name for it (owner rule, 2026-11-12). "retailer-titles": a Decoder page whose name has words ours lacks,
      and several retailers' titles for this product carry those words (`findDecoderByRetailerWords` in brand-inci.ts); the product keeps its own name.
      Absent when the page's title names the product. */
  identity?: "brand-catalogue" | "retailer-titles";
  /** Set on a third-party list that something gives us reason to doubt (src/lib/list-doubts.ts): another entry for the same product does not list an ingredient we
      would flag, or the brand says the product is free of something it lists. A contested list loses to any other list that passes (findBrandInci). */
  contested?: boolean;
}

export type InciOrigin = "decoder" | "brand-page" | "nykaa" | "database" | "retailer" | "owner-supplied";
export interface InciAlternative { source: string; origin: InciOrigin; count: number }

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

/** Fetch a page's raw server-rendered HTML (browser UA). Returns null on any
    failure — the caller then falls back to the keyless Jina reader. */
export async function fetchRawHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/* Some storefronts (Shopify rich-text fields) print a field into the page as a data dump rather than as markup, often in a
   hidden element: {"type"=>"root", "children"=>[{"type"=>"paragraph", "children"=>[{"type"=>"text", "value"=>"Aqua, ..."}]}]}
   (Ruby style) or the same with colons (JSON). Left as it is, the dump's punctuation is glued to the first and last entries
   of the list inside it, those fail as ingredient names and are dropped, and the list comes back short. Each dump is replaced
   by the text it holds. Every paragraph, and the field as a whole, is set off by commas, the one boundary the list reader splits on:
   prose before the field can then no longer swallow its first entry, and a footnote line after it ("*Ingredient from Organic
   Farming") can no longer swallow its last. */
const RICH_TEXT_ROOT = /\{\s*"type"\s*(?:=>|:)\s*"root"/g;
const RICH_TEXT_BLOCK = /"type"\s*(?:=>|:)\s*"(?:paragraph|heading|list-item)"/;
const RICH_TEXT_VALUE = /"value"\s*(?:=>|:)\s*"((?:[^"\\]|\\.)*)"/g;

/** Index just past the brace that closes the object starting at `start`, or -1 if it never closes. Braces inside quoted strings do not count. */
function endOfObject(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

function textOfRichText(dump: string): string {
  const unescape = (v: string) => v
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\([\\"/])/g, "$1")
    .replace(/\\[nrt]/g, " ");
  return dump.split(RICH_TEXT_BLOCK).slice(1)
    .map((block) => [...block.matchAll(RICH_TEXT_VALUE)].map((m) => unescape(m[1])).join(""))
    .filter((line) => line.trim())
    .join(" , ");
}

export function flattenRichTextDumps(html: string): string {
  let out = "";
  let from = 0;
  RICH_TEXT_ROOT.lastIndex = 0;
  for (let m = RICH_TEXT_ROOT.exec(html); m; m = RICH_TEXT_ROOT.exec(html)) {
    const end = endOfObject(html, m.index);
    if (end < 0) break; // cut off: leave the rest as it is
    out += `${html.slice(from, m.index)} , ${textOfRichText(html.slice(m.index, end))} , `;
    from = end;
    RICH_TEXT_ROOT.lastIndex = end;
  }
  return out + html.slice(from);
}

/** HTML → flat text, keeping ingredient punctuation (/, -, parentheses, commas). */
function stripTags(rawHtml: string): string {
  return flattenRichTextDumps(rawHtml)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ndash;|&mdash;/g, "-")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* Section headers that mark the END of an ingredient list (the accordion item
   that follows it), and address/regulatory boilerplate that can precede it. */
const STOP =
  /\b(how to use|directions?|benefits?|precautions?|storage|warnings?|key ingredients|about the brand|why (?:you'?ll|we) love|frequently asked|reviews?|country of origin|shelf life|net (?:wt|weight)|manufactured|marketed by|imported by|importer|customer care|expiry|best before)\b/i;

/* An "Ingredients:" label; the capture group is whatever ingredient text
   trails it on the same comma-token (e.g. "Product Ingredients Water"). */
const LABEL =
  /\b(?:full ingredients?|product ingredients?|ingredients?|inci)\b\s*[:\-]?\s*(.+)$/i;

/* At least one of these must appear in a candidate list for it to be accepted
   as an INCI — a plain comma-separated marketing sentence will not contain them. */
const ANCHOR =
  /\b(aqua|water|glycerin|glycerine|butylene glycol|niacinamide|cetearyl alcohol|phenoxyethanol|dimethicone|centella|sodium|tocopherol|caprylic\/capric|cetyl)\b/i;

/* A water-free formula (a dry shampoo, a balm, an oil, a powder) has none of the words above: Antinorm's High & Dry is "Zea Mays (Corn) Starch, Bentonite,
   Oryza Sativa (Rice) Starch, Magnesium Aluminum Silicate, Kaolin Powder, ...". What marks it as an ingredient list is the botanical INCI form: a Latin name, the
   common name in brackets, then the part used ("Zea Mays (Corn) Starch", "Cocos Nucifera (Coconut) Oil", "Maranta Arundinacea (Arrowroot) Root Powder"). Marketing
   copy does not write that, and a bracket with nothing after it ("Salicylic Acid (BHA)") is not it. Two such entries stand in for the word above. */
const BOTANICAL_INCI = /^[A-Za-z]{3,} [A-Za-z]{3,}(?: [A-Za-z]{3,})? \([A-Za-z][A-Za-z '\-]{1,38}\) [A-Za-z]{3,}/;

/* A retailer feature bullet ("8 Hours Water Resistant", "Dermatologically
   Tested") can satisfy ANCHOR by accident - "water" is a substring of a claim,
   not a real "Water"/"Aqua" ingredient entry. If most of the accepted run
   reads like ad copy rather than ingredient names, it is rejected outright
   rather than mis-stored as the product's INCI. */
const MARKETING_PHRASE_RE =
  /\b(free|resistant|protection|enriched|tested|proven|clinically|dermatologically|hours?|finish|non[\s-]?comedogenic|hypoallergenic|broad[\s-]spectrum|all skin types|suitable for)\b/i;

/* A strength printed after an entry: the actives block of a US-style label, "Octinoxate 6.7%, Titanium Dioxide 1.6%". The entry is the name; the strength
   is dropped from it (the quote keeps it). */
const TRAILING_STRENGTH_RE = /\s*\d+(?:[.,]\d+)?\s*%$/;

function looksLikeIngredient(t: string): boolean {
  const s = t.trim().replace(TRAILING_STRENGTH_RE, "");
  // One entry may give its name twice, joined by a slash: the INCI name and the name with its common name in brackets ("Prunus Amygdalus Dulcis Oil/Prunus
  // Amygdalus Dulcis (Sweet Almond) Oil", The Body Shop, 2026-11-21). Each name is held to the length and word limits on its own; read as one name the entry was
  // too long, and the list was cut after it, losing its water base. Each name must still be short enough to be one.
  const names = s.split(/\s*[/\\]\s*/).filter(Boolean);
  if (s.length < 2 || s.length > 150 || names.some((n) => n.length > 70)) return false;
  if (!/[a-z]/i.test(s)) return false; // must carry letters (drops "36", "007")
  if (/[.!?;:]$/.test(s)) return false; // sentence fragment, not an INCI item
  if (names.some((n) => (n.match(/\s+/g) || []).length > 7)) return false; // too many words for one item
  if (/https?:|@|www\.|\bpvt\b|\bltd\b|road|marg|compound|©|®™?/i.test(s)) return false;
  // Letters, digits, spaces and INCI punctuation only. A backslash separates the names of one entry in several languages on Estée Lauder-group pages (Bobbi
  // Brown, Clinique, MAC: "Water\\Aqua\\Eau", "Honey Extract\\Mel\\Extrait De Miel"); without it those entries were rejected and the list was cut at them
  // (Bobbi Brown Weightless Skin Foundation SPF 15, 2026-11-04: read 20 of 36, from the entry after the honey, with no water and no UV filter).
  return /^[A-Za-z0-9][A-Za-z0-9 ,\-\/\\().'’+&*]*$/.test(s);
}

const cleanTok = (s: string): string =>
  s.replace(TRAILING_STRENGTH_RE, "").replace(/\\/g, "/").replace(/\s+/g, " ").replace(/\s*\/\s*/g, "/").replace(/\s*-\s*/g, "-").trim();

/** The accepted list together with the raw text it was read from. */
export interface InciExtraction {
  /** Exactly what extractInciFromText returns for the same text. */
  ingredients: string[];
  /** The text span from the first to the last accepted entry, whitespace collapsed. */
  quote: string;
}

/* One comma-separated piece of the page text, with the offset in the ORIGINAL text of
   each of its characters. A numeric fragment re-joined across a comma ("1" + "2-Hexanediol")
   keeps the original offsets, so the quote is always a real slice of the page text. */
interface Part { text: string; map: number[] }

/* A fragment of a locant name that a comma cut off from the rest: "1" of "1,2-Hexanediol", "3-0" or
   "3-O" of "3-O-Ethyl Ascorbic Acid" printed as "3-0, ethyl ascorbic acid". No letters (or one letter
   after a hyphen), so it is never an entry itself, and it is re-joined to the piece after it. */
const LOCANT_FRAGMENT = /^[0-9]+(?:-[0-9A-Za-z])*$/;

/* What separates one entry from the next. A comma, or a middle dot: some brands print the list as "WATER· SODIUM LAUROYL SARCOSINATE· …" with no comma
   anywhere (3TENX, 2026-11-11), and read on commas alone the whole list was one piece, so no list was found and the analysis stayed grey. No INCI name holds a
   middle dot. Both are one character, so the offsets below stay exact. */
const SEPARATOR = /[,·]/;

function splitParts(text: string): Part[] {
  const pieces: { t: string; start: number; comma: number }[] = [];
  let pos = 0;
  for (const piece of text.split(SEPARATOR)) {
    const lead = piece.length - piece.trimStart().length;
    pieces.push({ t: piece.trim(), start: pos + lead, comma: pos + piece.length });
    pos += piece.length + 1;
  }
  const mapOf = (t: string, start: number) => Array.from({ length: t.length }, (_, k) => start + k);
  const parts: Part[] = [];
  for (let i = 0; i < pieces.length; i++) {
    let text0 = pieces[i].t;
    let map = mapOf(pieces[i].t, pieces[i].start);
    let lastComma = pieces[i].comma;
    while (LOCANT_FRAGMENT.test(text0) && i + 1 < pieces.length) {
      const next = pieces[++i];
      text0 = `${text0},${next.t}`;
      map = [...map, lastComma, ...mapOf(next.t, next.start)];
      lastComma = next.comma;
    }
    parts.push({ text: text0, map });
  }
  return parts;
}

/* Words that end in a full stop inside an INCI name, so the stop is not the end of a sentence:
   botanical ranks ("Vaccinum Sect. Cyanococcus", "Subsp.", "Ssp.", "Var.", "Spp.", "Sp.",
   "Cv.", "F."), colour index and strength wording ("Ci 60730/Ext. Violet 2", "Eq. To 15%
   Vitamin C"), "St. John's Wort", and the INCI name "Alcohol Denat.". A dotted abbreviation
   such as "q.s." is recognised by its inner stop. "Vit." is how some brands print a vitamin ("Ascorbic Acid (Vit. C)", "Niacinamide (Vit. B3)"): read as the end of a
   sentence it cut Prowl's list to "B3), Glycerin, ... Tocopherol (Vit" (2026-11-04). */
const DOT_ABBREVIATIONS = new Set([
  "sect", "subsp", "ssp", "spp", "sp", "var", "cv", "f", "ext", "eq", "denat", "st", "vit",
]);

/* A panel of a brand's highlights ("Key Ingredients", "Hero Ingredients") is not the ingredient list: Omeo's shampoo page prints "Key Ingredients Arnica Montana Flower
   Extract, Calendula ..., Lactic Acid" (7 botanicals, no water, no cleansing base) and it was published as the product's list (2026-11-04). A list the page introduces
   with such a label is refused whole; a real list under its own "Ingredients" or "Full ingredients" label elsewhere on the page is still read, because the label NEAREST
   the start of a list decides. */
const INGREDIENT_LABEL_WORDS = /\b(?:(key|hero|star|top|main|featured|highlighted?|signature)\s+)?(?:full ingredients?|product ingredients?|ingredients?|inci|actives?)\b/gi;
function introducedByHighlightLabel(window: string): boolean {
  let last: RegExpExecArray | null = null;
  for (const m of window.matchAll(INGREDIENT_LABEL_WORDS)) last = m;
  return !!last && !!last[1];
}

/** Whether the text before a full stop ends in a word whose stop is part of the name: one of the
    abbreviations above, or a dotted form such as "q.s.". */
function endsInAbbreviation(beforeStop: string): boolean {
  const word = /([A-Za-z]+(?:\.[A-Za-z]+)*)$/.exec(beforeStop)?.[1];
  return !!word && (word.includes(".") || DOT_ABBREVIATIONS.has(word.toLowerCase()));
}

/** The [start, end) ranges of the sentences in a piece of text. A full stop ends a
    sentence only when it follows a letter, digit or closing bracket, is followed by
    whitespace and a capital letter, and the word before it is not an abbreviation. The
    stop and the whitespace after it belong to no range. Decimals ("0.5") and a lower case
    word after the stop never split. Empty text has no sentences. */
export function sentenceSpans(text: string): [number, number][] {
  const spans: [number, number][] = [];
  let start = 0;
  for (const m of text.matchAll(/(?<=[A-Za-z0-9)])\.\s+(?=[A-Z])/g)) {
    const stop = m.index;
    if (endsInAbbreviation(text.slice(start, stop))) continue;
    spans.push([start, stop]);
    start = stop + m[0].length;
  }
  if (text.length > 0) spans.push([start, text.length]);
  return spans;
}

/* A piece split at its sentence ends, each sentence keeping the original offsets of its
   characters, so the quote is still a real slice of the page text. */
function splitSentences(p: Part): Part[] {
  const spans = sentenceSpans(p.text);
  if (spans.length < 2) return [p];
  return spans.map(([a, b]) => ({ text: p.text.slice(a, b), map: p.map.slice(a, b) }));
}

/* L'Oréal-group pages (Garnier, L'Oréal Paris, Maybelline, La Roche-Posay, CeraVe) print the formula's laboratory code in brackets right
   after the list: "... Sodium Chloride, Parfum / Fragrance. (F.I.L. B176670/1)". The code ends the list and is not an entry. A stop before
   a bracket is no sentence end (sentenceSpans wants a capital letter after it), so the piece holding the last entry was rejected whole
   and the list lost that entry: Garnier Micellar Oil-Infused Cleansing Water, 2026-11-04, read 22 of 23, the fragrance itself missing.
   Where the code closes the page the piece passed as one entry instead, with the code glued on ("Parfum/Fragrance. (F.I.L. B176670/1)").
   Both paths now end the entry, and the list, at the code. */
const FORMULA_CODE_RE = /\s*[([]\s*F\.\s?I\.\s?L\.[^()[\]]{0,40}[)\]]/i;

/** Where the last entry of a list ends inside text the entry rules reject whole, or 0 when the
    text holds none. Such text is a list's last entry printed with a full stop and followed by a
    sentence or a section header ("Citric Acid, Phenoxyethanol. How to Use ..."), or closing the
    page. The entry is the text before the first sentence end, or all of the text but a final
    stop. A final stop that belongs to an abbreviation ("Alcohol Denat.", "Aqua q.s.") stays in
    the entry. The entry must still pass looksLikeIngredient, so prose is not taken for one. A
    formula code after the entry ends it as a stop would (FORMULA_CODE_RE). */
function closingEntryEnd(t: string): number {
  const code = FORMULA_CODE_RE.exec(t);
  if (code && code.index > 0) {
    const head = t.slice(0, code.index);
    const end = closingEntryEnd(head);
    if (end > 0) return end;
    return looksLikeIngredient(head) ? head.trimEnd().length : 0;
  }
  const spans = sentenceSpans(t);
  if (spans.length > 1) {
    const end = spans[0][1];
    return looksLikeIngredient(t.slice(0, end)) ? end : 0;
  }
  const stop = /(?<=[A-Za-z0-9)])\.$/.exec(t)?.index;
  if (stop === undefined || !looksLikeIngredient(t.slice(0, stop))) return 0;
  return endsInAbbreviation(t.slice(0, stop)) ? t.length : stop;
}

/** Where the entry after an "Ingredients" label starts in text, or -1 when no label is followed by
    something that can be an entry. LABEL alone takes the first label word of the text, so an earlier
    "ingredient(s)" word in the same piece ("Every ingredient serves a function. ... View all other
    ingredients Glycerin") makes the capture long and looksLikeIngredient rejects it, and the real first
    entry is lost. The next label words are tried in turn, nearest first, and the first capture that can
    be an entry is the one taken. A first capture that can be an entry is used as before. */
function labelledEntryStart(text: string): number {
  const label = new RegExp(LABEL.source, "gi");
  for (let m = label.exec(text); m; m = label.exec(text)) {
    if (looksLikeIngredient(m[1])) return m.index + m[0].length - m[1].length;
    label.lastIndex = m.index + 1;
  }
  return -1;
}

/** Where an active with its strength ends when it is glued to a following "Ingredients" label ("Titanium Dioxide 1.6%Ingredients: Water"), or -1. */
function gluedActive(text: string): number {
  const m = /\d(?:[.,]\d+)?\s*%\s*(?=(?:(?:inactive|other)\s+)?ingredients?\b)/i.exec(text);
  if (!m) return -1;
  const end = m.index + m[0].trimEnd().length;
  return looksLikeIngredient(text.slice(0, end)) ? end : -1;
}

/* A gap: an empty piece (a doubled comma), or a piece with digits and a dash and no letters that the locant
   rule could not re-join ("3–0" with an en dash). Plain numbers ("36", "400072") are not a gap, and neither
   is a "+/-" separator, a bullet or a trailing comma. */
const isGap = (p: Part | undefined): boolean =>
  !!p && (p.text === "" || (!/[a-z]/i.test(p.text) && /[0-9]/.test(p.text) && /[-\u2010-\u2015\u2212]/.test(p.text)));

/** Whether the run that starts at piece `first` is the second half of a list cut in two by a gap: the pieces
    before the gap are three or more ingredient entries that open with Aqua or Water, the head of a list. The
    longer half would win and be published as the whole list, without its water base and actives. A label
    glued to the first entry ("Ingredients: Aqua") is looked through. Only a gap before the run counts: a
    secondary list after the main one ("... Parfum, , CI 77891, CI 77492") leaves the main list as read. */
function cutAtStart(parts: Part[], first: number): boolean {
  if (!isGap(parts[first - 1])) return false;
  const entry = (t: string) => looksLikeIngredient(t) && !STOP.test(t) && !MARKETING_PHRASE_RE.test(t);
  let n = 0;
  let opening = "";
  for (let i = first - 2; i >= 0; i--) {
    const t = parts[i].text;
    const at = labelledEntryStart(t);
    const labelled = at >= 0 && entry(t.slice(at));
    if (!labelled && !entry(t)) break;
    n++;
    opening = labelled ? t.slice(at) : t;
    if (labelled) break; // the label opens the list
  }
  return n >= 3 && /^(?:aqua|water|eau)\b/i.test(opening);
}

/** Parse the longest INCI-looking comma list out of flat page text, and the raw text
    span it came from. Null if no confident list is found. Deterministic, never invents
    an ingredient. This is the single decision procedure: extractInciFromText below is
    a thin wrapper, so the quote can never come from a different list than the one
    accepted. */
export function extractInciWithQuote(text: string): InciExtraction | null {
  const parts = splitParts(text);

  // Walk the tokens, keeping the longest contiguous run of ingredient-like items.
  let best: string[] = [];
  let bestSpan: [number, number] | null = null;
  let cur: string[] = [];
  let curSpan: [number, number] | null = null;
  // The piece each run starts at, so a gap right before the accepted run can be seen afterwards.
  let pieceNo = 0, curFirst = 0, bestFirst = 0;
  const push = (token: string, span: [number, number]) => {
    if (!cur.length) curFirst = pieceNo;
    cur.push(token);
    curSpan = curSpan ? [curSpan[0], span[1]] : span;
  };
  const flush = () => {
    if (cur.length > best.length) { best = cur.slice(); bestSpan = curSpan; bestFirst = curFirst; }
    cur = [];
    curSpan = null;
  };
  // Original-text span of p.text[from, to).
  const spanOf = (p: Part, from: number, to: number): [number, number] => [p.map[from], p.map[to - 1] + 1];

  /* Take p.text[from, to), which the rules above already accepted as one entry, into the run.
     When it holds a sentence end, the entry is page prose glued to ingredient text ("Xanthan
     Gum. Care Instructions Store in a cool", "especially after bathing. Ingredients Aqua"). A
     full stop that starts a new sentence ends the entry: each sentence is its own entry, the
     run ends at the stop, and the sentence after it starts a new candidate run (the longest
     run still wins, so prose never rides along with a list). A sentence after a stop that
     carries an "Ingredients" label starts at the ingredient after the label. Only entries
     accepted whole are looked at here; a piece the rules reject is rejected as before, apart
     from the last entry it may close the run with (pushClosing). A formula code in the entry
     (FORMULA_CODE_RE) ends both the entry and the run. */
  const pushEntry = (p: Part, from: number, to: number) => {
    if ((FORMULA_CODE_RE.exec(p.text.slice(from, to))?.index ?? 0) > 0) {
      const end = closingEntryEnd(p.text.slice(from, to));
      if (end > 0) push(cleanTok(p.text.slice(from, from + end)), spanOf(p, from, from + end));
      flush();
      return;
    }
    const whole: Part = { text: p.text.slice(from, to), map: p.map.slice(from, to) };
    const sentences = splitSentences(whole);
    if (sentences.length === 1) {
      push(cleanTok(whole.text), spanOf(p, from, to));
      return;
    }
    sentences.forEach((sentence, k) => {
      let entry = sentence;
      if (k > 0) {
        flush();
        const lm = LABEL.exec(sentence.text);
        if (lm && looksLikeIngredient(lm[1])) {
          const at = lm.index + lm[0].length - lm[1].length;
          entry = { text: sentence.text.slice(at), map: sentence.map.slice(at) };
        }
      }
      if (looksLikeIngredient(entry.text)) push(cleanTok(entry.text), spanOf(entry, 0, entry.text.length));
    });
  };

  /* p.text[0, to) was rejected whole by the rules above. When it holds the last entry of the run
     in progress printed with a full stop ("Phenoxyethanol. How to Use ..."), the entry joins the
     run; the caller then ends the run, as a stop ends a list. */
  const pushClosing = (p: Part, to: number) => {
    const end = closingEntryEnd(p.text.slice(0, to));
    if (end > 0) push(cleanTok(p.text.slice(0, end)), spanOf(p, 0, end));
  };

  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    pieceNo = i;
    const stopM = STOP.exec(p.text);
    if (stopM) {
      // A section header ends the current list. Keep any ingredient text before
      // it; a fresh "Ingredients:" label after it can start a new run.
      const head = p.text.slice(0, stopM.index).trim();
      if (looksLikeIngredient(head)) pushEntry(p, 0, head.length);
      else pushClosing(p, head.length);
      flush();
      const at = labelledEntryStart(p.text);
      if (at >= 0) pushEntry(p, at, p.text.length);
      continue;
    }
    if (looksLikeIngredient(p.text)) {
      pushEntry(p, 0, p.text.length);
      continue;
    }
    // Rejected token: a last entry printed with a full stop closes the run. If it ends
    // with an "Ingredients:" label, begin the next run at the trailing ingredient (so a
    // leading "Water" glued to the label survives).
    const at = labelledEntryStart(p.text);
    // The actives of a US-style label, then the rest under a second label, printed with no break between them: "Ingredients: Octinoxate 6.7%, Titanium
    // Dioxide 1.6%Ingredients: Water\\Aqua\\Eau, ...". The last active, with its strength, is glued to the second label. Both blocks are one formula, so the
    // run goes on through the label instead of starting again (which lost the UV filters). Only an entry that states a strength counts, so copy before a
    // label is never taken for an active.
    const glued = at >= 0 && cur.length ? gluedActive(p.text) : -1;
    if (glued > 0) {
      pushEntry(p, 0, glued);
      pushEntry(p, at, p.text.length);
      continue;
    }
    pushClosing(p, p.text.length);
    flush();
    if (at >= 0) pushEntry(p, at, p.text.length);
  }
  flush();

  if (best.length < 5 || !bestSpan) return null;
  if (!best.some((x) => ANCHOR.test(x)) && best.filter((x) => BOTANICAL_INCI.test(x)).length < 2) return null;
  const marketingHits = best.filter((x) => MARKETING_PHRASE_RE.test(x)).length;
  if (marketingHits / best.length >= 0.5) return null;
  if (cutAtStart(parts, bestFirst)) return null;
  const [from, to] = bestSpan as [number, number];
  if (introducedByHighlightLabel(text.slice(Math.max(0, from - 80), from + (best[0]?.length ?? 0) + 2))) return null;
  // De-dupe consecutive repeats (some pages print the list twice back-to-back).
  return {
    ingredients: best.filter((x, i) => i === 0 || x.toLowerCase() !== best[i - 1].toLowerCase()),
    quote: text.slice(from, to).replace(/\s+/g, " ").trim(),
  };
}

/** Parse the longest INCI-looking comma list out of flat page text. Empty if
    no confident list is found. Deterministic, never invents an ingredient. */
export function extractInciFromText(text: string): string[] {
  return extractInciWithQuote(text)?.ingredients ?? [];
}

/** Extract the INCI from a page's HTML. */
export function extractInciFromHtml(html: string): string[] {
  return extractInciFromText(stripTags(html));
}

/* ── A list that runs on from the page copy before it ──────────── */

/* Tags that start or end a block of text. The ones after the tag name are a space, "/" or ">", so a custom element such as <p-icon> is not one. */
const BLOCK_TAG = /<\/?(?:address|article|aside|blockquote|br|dd|details|dialog|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)(?=[\s/>])[^>]*>/gi;

/** The longest list found inside a single block of the page: the text between two block tags, with inline tags stripped. When
    the tags are stripped from the whole page the blocks run together, and a list that follows a heading or a paragraph with no
    punctuation between them ("... Clinically Tested Brands That Lead Aqua, Niacinamide, ...") has its first entry swallowed
    by the copy before it; as page copy that piece is far too long to be an entry and is dropped. Read on its own, the block
    holds the list and nothing else. A block that is not a list, or a list that a block boundary cuts in two, gives nothing or a
    shorter list: this is only ever consulted through extendFromBlocks. */
export function extractInciFromBlocks(rawHtml: string): InciExtraction | null {
  const html = flattenRichTextDumps(rawHtml).replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  let best: InciExtraction | null = null;
  // Each block as the tags cut it, and again with its line breaks kept inside it: a list printed over several <br> lines (3TENX, 2026-11-11) is in no single
  // block when every <br> is a boundary, so the next block's title stayed glued to its last entry ("METHYLISOTHIAZOLINONE Legal Information").
  const chunks = [...html.split(BLOCK_TAG), ...html.replace(/<br\b[^>]*>/gi, "\n").split(BLOCK_TAG)];
  for (const chunk of chunks) {
    if ((chunk.match(/[,·]/g)?.length ?? 0) < 4) continue; // five entries need four separators
    const ex = extractInciWithQuote(stripTags(chunk));
    if (ex && (!best || ex.ingredients.length > best.ingredients.length)) best = ex;
  }
  return best;
}

const sameEntry = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Whether `longer` holds `base`, entry for entry and in order, with more entries before it or after it. */
function containsRun(longer: string[], base: string[]): boolean {
  if (longer.length <= base.length) return false;
  for (let at = 0; at + base.length <= longer.length; at++) {
    if (base.every((entry, i) => sameEntry(longer[at + i], entry))) return true;
  }
  return false;
}

/** Whether the block reading `blocks` is the same list as `base` with the text a run-on glued to its two ends taken off: the same number of entries, the same
    entries between the first and the last, and a first entry that ends with the block's first (a label before it: "FULL INGREDIENTS Zea Mays (Corn) Starch") and a
    last entry that starts with the block's last (the next accordion's title after it: "Maize Starch MORE"). Identical lists are not "refined": nothing to change. */
function trimsEdges(blocks: string[], base: string[]): boolean {
  const n = base.length;
  if (blocks.length !== n || n < 3) return false;
  for (let i = 1; i < n - 1; i++) if (!sameEntry(blocks[i], base[i])) return false;
  const [first, last, blockFirst, blockLast] = [base[0].toLowerCase(), base[n - 1].toLowerCase(), blocks[0].toLowerCase(), blocks[n - 1].toLowerCase()];
  const firstOk = first === blockFirst || first.endsWith(` ${blockFirst}`);
  const lastOk = last === blockLast || last.startsWith(`${blockLast} `);
  return firstOk && lastOk && !(first === blockFirst && last === blockLast);
}

/** The list read from the page's visible text, put right by the list read in its own block. The block reading is used when it holds the visible list whole and in
    order with more entries (the page copy swallowed some), or when it is the same list with the text glued to its first and last entries taken off. It never
    replaces, reorders or shortens a list otherwise, and never supplies a list the visible reading refused (a list cut in two by a gap, or none). */
export function extendFromBlocks(visible: InciExtraction | null, html: string): InciExtraction | null {
  return refineFrom(visible, extractInciFromBlocks(html));
}

const wordsIn = (entries: string[]): string[] => entries.join(" ").toLowerCase().split(/\s+/).filter(Boolean);

/** Whether `visible` is nothing but `block` printed more than once. A store prints the same list under every pack size, and read as one text the copies run together,
    the last entry of one glued to the first of the next: "Phenoxyethanol Aqua" (SkinInspired's green sunscreen, 2026-12-24: 41 entries for 21). Every word must be the
    block's, in the block's order, so two different lists are never taken for one. The last copy may be cut short; a label may be glued to the first entry. */
function repeatsBlock(visible: string[], block: string[]): boolean {
  if (block.length < 5 || visible.length <= block.length) return false;
  const all = wordsIn(visible), one = wordsIn(block);
  const label = wordsIn(visible.slice(0, 1)).length - 1;
  for (let from = 0; from <= label; from++) {
    if (all.length - from > one.length && all.slice(from).every((w, i) => w === one[i % one.length])) return true;
  }
  return false;
}

function refineFrom(visible: InciExtraction | null, blocks: InciExtraction | null): InciExtraction | null {
  if (!visible) return null;
  return blocks && (containsRun(blocks.ingredients, visible.ingredients) || trimsEdges(blocks.ingredients, visible.ingredients) || repeatsBlock(visible.ingredients, blocks.ingredients)) ? blocks : visible;
}

/* A blank line or a heading line: where one paragraph of a reader's markdown ends and the next begins. */
const PARAGRAPH_BREAK = /\n[ \t]*\n|\n(?=[ \t]*#{1,6}\s)/;

/** The markdown counterpart of extractInciFromBlocks, for a page read through the Jina reader (a store that refuses a plain fetch). The longest list found inside one
    paragraph. 3TENX (2026-11-11) prints "Full Ingredients List", a blank line, then the list, then a "### Legal Information" heading: read as one text, the label
    swallowed Water and the heading swallowed Methylisothiazolinone, and a shampoo list with no water is refused. Read on its own, the paragraph holds the list and nothing else. */
export function extractInciFromParagraphs(markdown: string): InciExtraction | null {
  let best: InciExtraction | null = null;
  for (const chunk of markdown.split(PARAGRAPH_BREAK)) {
    if ((chunk.match(/[,·]/g)?.length ?? 0) < 4) continue;
    const ex = extractInciWithQuote(chunk);
    if (ex && (!best || ex.ingredients.length > best.ingredients.length)) best = ex;
  }
  return best;
}

/** The list read from the whole markdown, put right by the list read in its own paragraph, on the same terms as extendFromBlocks. */
export function extendFromParagraphs(visible: InciExtraction | null, markdown: string): InciExtraction | null {
  return refineFrom(visible, extractInciFromParagraphs(markdown));
}

/* ── A list printed one ingredient to a bullet ───────────────────── */

/* A list the page itself labels as its ingredients, an element with "ingredient" in its id or class: <ul id="custom_ingredients">. */
const LABELLED_LIST = /<(ul|ol)\b[^>]*\b(?:id|class)\s*=\s*"[^"]*ingredient[^"]*"[^>]*>([\s\S]*?)<\/\1>/gi;

/* Menus and filters say "ingredient" too. Be Minimalist's header carries <ul id="SiteNavLabel-shop-by-ingredients-sidebar"> with "Back, Vitamin C, BHA / Salicylic Acid, Retinoid / Retinol,
   Niacinamide, UV Filters, Ceramide" (and a second, "Capixyl, Maleic Acid, Peptide, Carnitine"), which the reader took for the product's ingredients (2026-11-04). Such a list is
   refused when its own tag marks it as navigation, when most of its items are links (an ingredient list is plain text), or when an item is a menu control ("Back"). */
const MENU_TAG = /nav|menu|filter|facet|shop-?by|dropdown|drop-down|breadcrumb/i;
const MENU_CONTROL = /^(?:back|close|menu|more|next|previous|view all|shop all|see all|show all)$/i;

/** Lakme's product page prints its 40 ingredients as <li>Water</li><li>Paraffinum Liquidum</li>..., twice (a tab for each screen size), with no comma anywhere. The list reader
    splits on commas, so it saw none. A bulleted list that the page labels as its ingredients is read item by item, and the items are put in the one form the rules above read
    (joined with ", "; the quote is that text). It is taken only when it has five or more items, none of them holds a comma (a comma list in a bullet is read as text already),
    and the rules accept EVERY item as an entry, so a list with something else among the ingredients is refused whole, never read in part. A menu is never read (see MENU_TAG). Lists the page does not label, and
    bullets that carry only the key ingredients (under five), are never read this way. */
export function extractInciFromListItems(rawHtml: string): InciExtraction | null {
  const html = rawHtml.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  let best: InciExtraction | null = null;
  for (const list of html.matchAll(LABELLED_LIST)) {
    if (MENU_TAG.test(list[0].slice(0, list[0].indexOf(">") + 1))) continue; // the element's own tag marks it as a menu or a filter
    const rawItems = [...list[2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((li) => li[1]);
    const items = rawItems.map((li) => stripTags(li)).filter(Boolean);
    if (items.length < 5 || items.some((item) => item.includes(",") || MENU_CONTROL.test(item))) continue;
    if (rawItems.filter((li) => /<a\b[^>]*\bhref\s*=/i.test(li)).length * 2 > rawItems.length) continue; // mostly links: a menu, not a list
    const ex = extractInciWithQuote(items.join(", "));
    const wanted = items.filter((item, i) => i === 0 || item.toLowerCase() !== items[i - 1].toLowerCase()).length; // the extractor drops a repeat of the entry before
    if (ex && ex.ingredients.length === wanted && (!best || ex.ingredients.length > best.ingredients.length)) best = ex;
  }
  return best;
}

/* ── A list printed as a table, one ingredient to a row ───────── */

const TABLE_HEADER = /^(?:full\s+|all\s+)?(?:ingredients?|inci)(?:\s+(?:names?|list))?$/i;
/** A table of hero ingredients is short; a whole formula in a table has at least this many. */
const TABLE_MIN = 8;

/** Pilgrim's product pages print the formula as a table, "Ingredient | Ingredient Type | Source | Benefit", so read as text every name is glued to its type and its
    benefit and no list is found (2026-12-28). The first column is read when its own heading says it holds the ingredients. A cell may hold two ("Anhydroxylitol ,
    Xylitylglucoside"). As with bullets, the rules must accept EVERY entry or the table is refused whole; a table under a "Key ingredients" label is refused; and when a page
    has tables that differ (a kit), none is guessed at. The same table printed twice, for two screen sizes, is one. */
export function extractInciFromTables(rawHtml: string): InciExtraction | null {
  const html = rawHtml.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const found = new Map<string, InciExtraction>();
  for (const table of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)) {
    const firstCells = [...table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
      .map((row) => /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/i.exec(row[1])?.[1])
      .filter((cell): cell is string => cell !== undefined)
      .map((cell) => stripTags(cell).trim());
    if (!TABLE_HEADER.test(firstCells[0] ?? "")) continue;
    if (/\b(?:key|hero|star|active)\s+ingredients?\W*$/i.test(stripTags(html.slice(Math.max(0, table.index - 600), table.index)).trim())) continue;
    const text = firstCells.slice(1).filter(Boolean).join(", ");
    const wanted = splitParts(text).map((p) => cleanTok(p.text)).filter((name, i, all) => i === 0 || name.toLowerCase() !== all[i - 1].toLowerCase());
    const ex = extractInciWithQuote(text);
    if (!ex || ex.ingredients.length < TABLE_MIN || ex.ingredients.join("\n") !== wanted.join("\n")) continue; // every entry, whole, as printed
    found.set(ex.ingredients.join("\n").toLowerCase(), ex);
  }
  return found.size === 1 ? [...found.values()][0] : null;
}

/* ── Lists the page ships in its own data ─────────────────────── */

/* Names storefronts give the full ingredient text in their page data. Only a STRING value counts: the
   same payload carries "keyIngredients":[...] and "ingredients":[{...}] arrays for every product it links. */
const EMBEDDED_KEY =
  "(?:ingredients?_?list|ingredient_?text|full_?ingredients?(?:_?list)?|inci(?:_?list|_?ingredients?)?|ingredients?)";
/* Inside a JS string literal, as a Next.js flight chunk carries it: \"key\":\"value\", with < as <. The
   field must end at a \" that is followed by more JSON, so a value cut by an inner quote is skipped. */
const ESCAPED_FIELD = new RegExp(String.raw`\\"${EMBEDDED_KEY}\\"\s*:\s*\\"((?:\\u[0-9a-fA-F]{4}|\\[\\/bfnrt]|[^"\\])*)\\"(?=\s*[,}\]])`, "gi");
/* Plain JSON: __NEXT_DATA__, JSON-LD, a Shopify product blob. */
const PLAIN_FIELD = new RegExp(String.raw`"${EMBEDDED_KEY}"\s*:\s*"((?:[^"\\]|\\.)*)"`, "gi");

/** How far before a field its product's own handle must appear. A page's data names its product (slug,
    handle) right before the fields that belong to it; the nearest sat 858 characters before on Alteryst. */
const EMBEDDED_REACH = 6000;

/** The last path segment of a product URL when it names the product ("vitamin-c-e-mineral-sunscreen"),
    which is how a storefront's data names it too. Null for a bare domain or a short id. */
function productHandle(url: string): string | null {
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    const handle = decodeURIComponent(last).toLowerCase().replace(/\.html?$/, "");
    return handle.split("-").length >= 3 ? handle : null;
  } catch {
    return null;
  }
}

/** The full ingredient list a page keeps in its own data and draws in a popup, with the text it was read
    from. It goes through the same list rules as page text (extractInciWithQuote), and is used only when:
      - the URL names the product, and that name appears within EMBEDDED_REACH characters before the field,
        so a list belonging to a product the page merely links to is not taken;
      - the page holds exactly one distinct list, so a page that ships several is never guessed at.
    Null otherwise. Deterministic, never invents an ingredient. */
export function extractEmbeddedInci(html: string, pageUrl: string): InciExtraction | null {
  const handle = productHandle(pageUrl);
  if (!handle) return null;
  const found = new Map<string, InciExtraction>();
  for (const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const body = script[1];
    for (const field of [ESCAPED_FIELD, PLAIN_FIELD]) {
      for (const m of body.matchAll(field)) {
        const at = m.index ?? 0;
        if (!body.slice(Math.max(0, at - EMBEDDED_REACH), at).toLowerCase().includes(handle)) continue;
        let value: string;
        try { value = JSON.parse(`"${m[1]}"`) as string; } catch { continue; }
        const ex = extractInciWithQuote(stripTags(value));
        if (ex && ex.ingredients.length >= 5) found.set(ex.ingredients.join("\n").toLowerCase(), ex);
      }
    }
  }
  return found.size === 1 ? [...found.values()][0] : null;
}

/* ── The page's own titles ────────────────────────────────────── */

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-",
  rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', trade: "", reg: "", copy: "",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : " ";
    }
    return ENTITIES[body.toLowerCase()] ?? m;
  });
}

const tidy = (s: string): string => decodeEntities(s).replace(/\s+/g, " ").trim();

function metaContent(html: string, key: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {};
    for (const a of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? "";
    if ((attrs.property ?? attrs.name ?? "").toLowerCase() === key && attrs.content) return tidy(attrs.content) || null;
  }
  return null;
}

/** The titles a product page gives itself, best first (title tag, og:title, first
    h1), and its og:site_name. Markup only: nothing is guessed from the body text. */
export function extractPageMeta(html: string): { titles: string[]; siteName: string | null } {
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const titles = [titleTag ? tidy(titleTag) : "", metaContent(html, "og:title") ?? "", h1 ? stripTags(h1) : ""].filter(Boolean);
  return { titles: [...new Set(titles)], siteName: metaContent(html, "og:site_name") };
}

/** The same, from a markdown scrape: its "Title:" line and the first heading. */
export function extractMarkdownTitles(md: string): string[] {
  const titleLine = md.match(/^Title:\s*(.+)$/m)?.[1];
  const heading = md.match(/^#\s+(.+)$/m)?.[1]?.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  return [...new Set([titleLine, heading].map((t) => (t ? tidy(t) : "")).filter(Boolean))];
}

/** "Full Ingredient List", "Ingredients:" or "Key ingredients" standing inside one of the first entries, with the first ingredient after it. */
const GLUED_LABEL = /\b(?:full\s+)?ingredients?(?:\s+list)?\s*:?\s+/i;

/** A page that prints no line break between its copy and the list label ("...and address uneven texture Full Ingredient List Water, Glycerin") glues the copy and the
    label onto the first entries: Beauty of Joseon's list began "soothe", "and address uneven texture Full Ingredient List Water". The list starts after the label; the
    entries before it are page copy. Applied to a page read, not to extractInciWithQuote, which must keep agreeing with the extractor it replaced. */
export function startAtListLabel(ex: InciExtraction | null): InciExtraction | null {
  if (!ex) return ex;
  // "Full Ingredients List WATER· ...": the reader takes "Ingredients" as the label and leaves its last word on the first entry ("List WATER", 3TENX 2026-11-11).
  // No INCI name begins with the word "List", so it is taken off when what follows is an ingredient.
  const leftover = /^list\s+/i.exec(ex.ingredients[0] ?? "");
  if (leftover && looksLikeIngredient(ex.ingredients[0].slice(leftover[0].length)) && /^list\s+/i.test(ex.quote)) {
    return { ingredients: [ex.ingredients[0].slice(leftover[0].length), ...ex.ingredients.slice(1)], quote: ex.quote.replace(/^list\s+/i, "") };
  }
  const at = ex.ingredients.slice(0, 3).findIndex((x) => GLUED_LABEL.test(x));
  if (at < 0) return ex;
  const inItem = GLUED_LABEL.exec(ex.ingredients[at])!;
  const first = ex.ingredients[at].slice(inItem.index + inItem[0].length).trim();
  const inQuote = GLUED_LABEL.exec(ex.quote);
  if (!first || !looksLikeIngredient(first) || !inQuote) return ex;
  return { ingredients: [first, ...ex.ingredients.slice(at + 1)], quote: ex.quote.slice(inQuote.index + inQuote[0].length).trim() };
}

/** Whether a name is an ingredient the reference data holds: its exact normalised lookup (src/lib/ingredient-db.ts), or a water / fragrance synonym
    the normaliser folds ("Water", "Eau", "Parfum", "Perfume"), which the data holds under another name or not at all. Nothing is guessed. */
function isKnownIngredient(name: string): boolean {
  if (lookupIngredient(name)) return true;
  const { canonical } = normaliseIngredient(name);
  return canonical === "Water" || canonical === "Fragrance" || !!lookupIngredient(canonical);
}

/** The most words a last entry may be read from, and so how far into the copy after a list the reader looks. */
const CLOSING_ENTRY_WORDS = 5;

/** The last entry of a list that page copy follows with no punctuation between them ("... Carbomer, Ethylhexylglycerin You might also like Salicylic Acid + LHA
    2% Cleanser Acne"). The comma piece that holds it also holds the copy, is far too long to be an entry and is rejected whole, so the list comes back one entry
    short, in the sentence rule's mirror image: extractInciWithQuote ends the list at the full stop of a last entry, this finds the one a stop does not mark.
    Applied to a page read with the page text the list was read from, not to extractInciWithQuote, which must keep agreeing with the extractor it replaced.

    The text right after the quote must be a comma and then words, and the first 1 to 5 of them (the longest that does) must be exactly an ingredient the reference
    data holds, so a heading or a sentence is never taken for one. Further guards: it is not half of an "(and)" blend, the word after it must not be lower case (a sentence that happens to open on an
    ingredient name: "Glycerin helps skin ..."), the entry must not repeat one already in the list, and it is printed the way the page prints it. One entry at most is
    added, at the end: the list is never reordered or shortened, and no entry is invented. The quote is extended to cover it. Where the quote occurs more than once in
    the page text, the first occurrence that is followed by such an entry is used. */
export function completeLastEntry(ex: InciExtraction | null, pageText: string): InciExtraction | null {
  if (!ex) return ex;
  const text = pageText.replace(/\s+/g, " ");
  const have = new Set(ex.ingredients.map((x) => x.toLowerCase()));
  for (let at = text.indexOf(ex.quote); at >= 0; at = text.indexOf(ex.quote, at + 1)) {
    const end = at + ex.quote.length;
    const after = /^ ?, ?/.exec(text.slice(end));
    if (!after) continue;
    const start = end + after[0].length;
    const words = [...text.slice(start, start + 200).matchAll(/\S+/g)].slice(0, CLOSING_ENTRY_WORDS + 1);
    for (let n = Math.min(words.length, CLOSING_ENTRY_WORDS); n >= 1; n--) {
      const last = words[n - 1];
      const entryEnd = start + last.index + last[0].length;
      const entry = text.slice(start, entryEnd);
      if (entry.includes(",") || !looksLikeIngredient(entry) || !isKnownIngredient(entry)) continue;
      // "(and)" joins the parts of a blend ("Aqua (and) Butylene Glycol (and) Crambe ..."): half a blend is not an entry, and a name with "(and)" after it opens one.
      if (/\(and\)/i.test(entry) || /^\(and\)/i.test(words[n]?.[0] ?? "")) continue;
      if (/^[a-z]/.test(words[n]?.[0] ?? "")) continue;
      const tidy = cleanTok(entry);
      if (have.has(tidy.toLowerCase())) continue;
      return { ingredients: [...ex.ingredients, tidy], quote: text.slice(at, entryEnd).trim() };
    }
  }
  return ex;
}

/** Where the first full stop that ends a sentence is in a piece, or -1: after a letter, digit or closing bracket and before whitespace or the end, and not the stop of an
    abbreviation ("Alcohol Denat.", "Vaccinum Sect. Cyanococcus"). Whatever follows it counts: a capital letter, or the "##" of a markdown heading. */
function firstStopOf(piece: string): number {
  for (const m of piece.matchAll(/(?<=[A-Za-z0-9)])\.(?=\s|$)/g)) if (!endsInAbbreviation(piece.slice(0, m.index))) return m.index;
  return -1;
}

/** A blend written the INCI way, "A (and) B (and) C": the components, or null when the text is not one or a component could not be an entry. */
function premixComponents(piece: string): string[] | null {
  if (!/\(and\)/i.test(piece)) return null;
  const parts = piece.split(/\s*\(and\)\s*/i).map((x) => x.trim());
  return parts.length >= 2 && parts.every((x) => looksLikeIngredient(x) && !MARKETING_PHRASE_RE.test(x)) ? parts : null;
}

/** The most comma pieces read past the end of a list to finish it. */
const PREMIX_REACH = 80;

/** A list that a "(and)" blend cut short. Brands print a blend as one comma piece, "Aqua (and) Butylene Glycol (and) Crambe Maritima Leaf Extract": nine words, far
    too long to be one entry, so the reader rejected it and the list ended at the blend, with every entry after it lost (WishCare's Retinal Shot: 19 of 38, the
    retinal itself missing). Applied to a page read with the page text the list was read from, not to extractInciWithQuote.

    Only when the text right after the quote is a comma and a blend whose components could each be an entry: then the pieces that follow are read on, a blend or a plain
    entry at a time, until one is neither (page copy, a section header: the entry before a header, or before a sentence's full stop, still counts). From then on each blend is its
    own components, in label order, throughout the list, and a name a blend repeats ("Aqua" opening a blend after Aqua opened the list) is named once. A list that no blend cut short
    is returned as it was, so lists read correctly today do not change. The quote is extended to the last entry read. Nothing is invented: every entry is text of the page. */
export function extendThroughPremixes(ex: InciExtraction | null, pageText: string): InciExtraction | null {
  if (!ex) return ex;
  const text = pageText.replace(/\s+/g, " ");
  for (let at = text.indexOf(ex.quote); at >= 0; at = text.indexOf(ex.quote, at + 1)) {
    let pos = at + ex.quote.length;
    let end = pos;
    const read: string[] = [];
    let cut = false;
    for (let piecesRead = 0; piecesRead < PREMIX_REACH; piecesRead++) {
      const sep = /^ ?, ?/.exec(text.slice(pos));
      if (!sep) break;
      const start = pos + sep[0].length;
      let stop = text.indexOf(",", start);
      let piece = text.slice(start, stop < 0 ? text.length : stop);
      while (LOCANT_FRAGMENT.test(piece.trim()) && stop >= 0) { // "1" + "2-Hexanediol": a comma inside a name
        const next = text.indexOf(",", stop + 1);
        piece = text.slice(start, next < 0 ? text.length : next);
        stop = next;
      }
      // Does a section header or a sentence's full stop end the list inside this piece? If not, a blend or (once a blend has cut the list) a plain entry goes on with it.
      const header = STOP.exec(piece);
      const stopAt = firstStopOf(piece);
      if (!header && stopAt < 0) {
        const blend = premixComponents(piece);
        const plain = !blend && cut && looksLikeIngredient(piece) && !MARKETING_PHRASE_RE.test(piece);
        if (blend || plain) {
          if (blend) cut = true;
          read.push(...(blend ?? [cleanTok(piece)]));
          end = start + piece.length;
          if (stop < 0) break;
          pos = stop;
          continue;
        }
      }
      // The list ends here: the entry before a header or a stop still counts ("Betaine How to use ...", "Betaine. ## Pairs well with ..."), as the extractor reads one.
      // Never when no blend has cut the list: the entry is then the extractor's business, not this step's.
      const cutAt = Math.min(header ? header.index : Infinity, stopAt >= 0 ? stopAt : Infinity);
      const lastEnd = Number.isFinite(cutAt) ? piece.slice(0, cutAt).trimEnd().length : closingEntryEnd(piece);
      const last = piece.slice(0, lastEnd).trim();
      const entry = premixComponents(last) ?? (last && looksLikeIngredient(last) && !MARKETING_PHRASE_RE.test(last) ? [cleanTok(last)] : null);
      if (cut && entry) { read.push(...entry); end = start + lastEnd; }
      break;
    }
    if (!cut) continue;
    const all: string[] = [];
    const seen = new Set<string>();
    for (const entry of [...ex.ingredients, ...read]) {
      for (const part of premixComponents(entry) ?? [entry]) {
        const key = part.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        all.push(cleanTok(part));
      }
    }
    return { ingredients: all, quote: text.slice(at, end).trim() };
  }
  return ex;
}

/** A blend printed with its parts in brackets, cut at the commas inside them: "Pentavitin (Saccharide Isomerate", "Aqua", "Sodium Citrate)". The bracket is closed on
    the first part and taken off the last. Every part stays an entry of its own, so each is still screened by name; nothing is added, dropped or reordered. Left as
    it was printed when the bracket has no name before it, or does not close on a later entry within MAX_BLEND_PARTS. */
const MAX_BLEND_PARTS = 12;
export function closeCutBrackets(ingredients: string[]): string[] {
  const depth = (s: string) => (s.match(/\(/g)?.length ?? 0) - (s.match(/\)/g)?.length ?? 0);
  const out = [...ingredients];
  for (let i = 0; i < out.length; i++) {
    if (depth(out[i]) !== 1 || out[i].startsWith("(")) continue;
    for (let j = i + 1; j < out.length && j <= i + MAX_BLEND_PARTS; j++) {
      const d = depth(out[j]);
      if (d === 0) continue;
      if (d === -1 && out[j].endsWith(")")) {
        out[i] = `${out[i]})`;
        out[j] = out[j].slice(0, -1).trimEnd();
        i = j;
      }
      break;
    }
  }
  return out;
}

/** Resolve a product page URL to its published INCI. Tries the raw HTML first
    (keeps accordion content the Jina reader collapses), then the keyless Jina
    reader as a fallback for bot-protected storefronts. Null if neither yields a
    confident list. Also returns the raw text span the list was read from and the
    page's own titles; neither changes which list is accepted. */
export async function fetchInciFromProductPage(url: string): Promise<PageINCI | null> {
  const html = await fetchRawHtml(url);
  if (html) {
    // The visible text first, with any entry a run-on from the copy before the list hid put back (the list read on its own, in its block), then started after a label glued to the copy;
    // the page's own data wins only when it holds a longer list (the markup shows the key ingredients, or a list cut short, and the popup shows the whole).
    // Then a last entry that the copy after the list ran on from is put back (completeLastEntry).
    const pageText = stripTags(html);
    const visible = completeLastEntry(extendThroughPremixes(startAtListLabel(extendFromBlocks(extractInciWithQuote(pageText), html)), pageText), pageText);
    // A list the page labels as its ingredients and prints one to a bullet or one to a table row, and the page's own data, each win only when they hold a longer list than the visible text.
    let ex = visible;
    for (const other of [extractInciFromListItems(html), extractInciFromTables(html), extractEmbeddedInci(html, url)]) if (other && (!ex || other.ingredients.length > ex.ingredients.length)) ex = other;
    if (ex && ex.ingredients.length >= 5) {
      const meta = extractPageMeta(html);
      return { ingredients: closeCutBrackets(ex.ingredients), source: url, quote: ex.quote, pageTitles: meta.titles, siteName: meta.siteName };
    }
  }
  // Fallback: the Jina reader (handles pages a plain fetch is blocked from).
  const md = await fetchPageMarkdown(url);
  if (md) {
    const ex = readMarkdownList(md);
    if (ex) return { ingredients: ex.ingredients, source: url, quote: ex.quote, pageTitles: extractMarkdownTitles(md), siteName: null };
  }
  return null;
}

/** Markdown escapes a reader adds in front of plain characters: "Water\\Aqua\\Eau" is the page's "Water\Aqua\Eau", "\[+/- Mica" its "[+/- Mica". The list is read,
    and quoted, as the page prints it. */
export const unescapeMarkdown = (md: string): string => md.replace(/\\([\\[\]()*_#>~`|.+-])/g, "$1");

/** The list in a page read as markdown (the Jina reader's text, or a rendered page's), with the text it was read from, or null when it holds no list of five or more. */
export function readMarkdownList(markdown: string): InciExtraction | null {
  const md = unescapeMarkdown(markdown);
  // The list's own paragraph read whole, then started after a label glued to it, carried through "(and)" blends that cut it short, and to its last entry.
  const ex = completeLastEntry(extendThroughPremixes(startAtListLabel(extendFromParagraphs(extractInciWithQuote(md), md)), md), md);
  return ex && ex.ingredients.length >= 5 ? { ...ex, ingredients: closeCutBrackets(ex.ingredients) } : null;
}

/** Open a page's ingredient panel: every element whose own text is just "Ingredients", "Full Ingredients", "Ingredient List" or "Full Ingredient List" (with or without
    a colon) is clicked, through the button, tab, summary or toggle that holds it. A link to another page is never followed (a site menu's "Ingredients" page is not
    this product's list); only a link within the page ("#ingredients") is. One script, so it runs in one step. */
export const INGREDIENT_TAB_SCRIPT = `(function(){
  var re=/^\\s*(?:full\\s+)?ingredients?(?:\\s+list)?\\s*:?\\s*[+\\-]?\\s*$/i;
  var own=function(e){return re.test(e.textContent||'')&&![].some.call(e.children,function(c){return re.test(c.textContent||'')});};
  var els=[].slice.call(document.querySelectorAll('body *')).filter(own).slice(0,8);var n=0;
  els.forEach(function(e){
    var t=e.closest('button,summary,[role=tab],[role=button],[aria-controls],[aria-expanded],[data-toggle],[data-bs-toggle],label,a')||e;
    if(t.tagName==='A'){var h=t.getAttribute('href')||'';if(h&&h.charAt(0)!=='#'&&h.indexOf('javascript:')!==0)return;}
    try{t.scrollIntoView({block:'center'});t.click();n++;}catch(x){}
  });
  return n;})()`;
export const INGREDIENT_TAB_ACTIONS: RenderAction[] = [
  { type: "wait", milliseconds: 2000 }, { type: "executeJavascript", script: INGREDIENT_TAB_SCRIPT }, { type: "wait", milliseconds: 1500 },
];
/** How long a brand page may take to render with its tab opened. */
export const RENDERED_READ_MS = 20_000;

/** A brand page whose list is behind a click: the page is opened in a browser, its "Ingredients" tab or accordion clicked, and the opened text read. Used only after the
    plain read found no list (Estée Lauder prints its list only in an "Ingredients" panel that loads when clicked: no plain or reader fetch sees it, 2026-11-12). Every
    check a list must pass still applies; this only lets the reader see text the page shows a shopper. Null when the page cannot be rendered or holds no list. */
export async function fetchInciFromRenderedPage(url: string, render: typeof fetchRenderedPage = fetchRenderedPage): Promise<PageINCI | null> {
  const page = await render(url, INGREDIENT_TAB_ACTIONS, RENDERED_READ_MS);
  if (!page) return null;
  const ex = readMarkdownList(page.markdown);
  if (!ex) return null;
  const titles = [...new Set([...(page.title ? [tidy(page.title)] : []), ...extractMarkdownTitles(page.markdown)].filter(Boolean))];
  return { ingredients: ex.ingredients, source: url, quote: ex.quote, pageTitles: titles, siteName: null };
}
