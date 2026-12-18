/* Rules for scripts/rebuild-list.mts: which reviews were lost with the product_reviews table, which
   can be restored exactly from a local backup, and what regenerating the rest would cost.

   Pure: no network, no filesystem. Two honest limits are built in:
     - The list is only as complete as the places a slug survives (the search log, the census and
       other local reports). `unknownRemainder` says how many lost rows no source names.
     - The cost is an ESTIMATE from stated assumptions (token counts, retries, rates), always
       returned as a low / typical / high range, never a single figure. */

export interface SearchRow { query?: string | null; product_slug?: string | null; created_at?: string | null }
export interface CensusEntry { slug: string; standing?: string | null }
export interface NamedCandidate { slug: string; brand?: string | null; productName?: string | null }

export type KnownFrom = "search" | "census" | "image-candidates";

export interface RebuildItem {
  slug: string;
  /** The text to feed the review pipeline. */
  query: string;
  /** Where `query` came from: the product's stored name (best), a user's search, or the slug itself (weakest). */
  queryFrom: "name" | "search" | "slug";
  /** Other distinct search texts for the same slug, newest first (at most 3). */
  otherQueries: string[];
  searches: number;
  lastSearched: string | null;
  /** The standing the census recorded before the loss, to compare after a rebuild. */
  previousStanding: string | null;
  knownFrom: KnownFrom[];
}

export interface RebuildPlan {
  items: RebuildItem[];
  /** Slugs named by any source, minus retracted ones. */
  knownTotal: number;
  /** Backup slugs: restorable exactly, so not in `items`. */
  restorableFromBackup: number;
  excludedRetracted: number;
  /** Rows expected to have existed minus every slug any source names (retracted ones included, since
      they were rows too). A floor, never below 0. */
  unknownRemainder: number;
  queryFromCounts: Record<RebuildItem["queryFrom"], number>;
}

const clean = (s: unknown): string => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");

function nameQuery(c: NamedCandidate): string {
  const brand = clean(c.brand);
  const name = clean(c.productName);
  if (!name) return "";
  return brand && !name.toLowerCase().startsWith(brand.toLowerCase()) ? `${brand} ${name}` : name;
}

/** "be-minimalist-salicylic-acid-2" -> "be minimalist salicylic acid 2". Weak, so it is marked. */
export function queryFromSlug(slug: string): string {
  return slug.replace(/-+/g, " ").trim();
}

export function buildRebuildPlan(input: {
  backupSlugs: string[];
  searches: SearchRow[];
  census: CensusEntry[];
  candidates: NamedCandidate[];
  retracted: Set<string>;
  expectedRows: number;
}): RebuildPlan {
  const backup = new Set(input.backupSlugs);
  const bySlug = new Map<string, {
    searches: { query: string; at: string }[]; standing: string | null; name: string; from: Set<KnownFrom>;
  }>();
  const entry = (slug: string) => {
    let e = bySlug.get(slug);
    if (!e) { e = { searches: [], standing: null, name: "", from: new Set() }; bySlug.set(slug, e); }
    return e;
  };

  for (const s of input.searches) {
    const slug = clean(s.product_slug);
    if (!slug) continue;
    const e = entry(slug);
    e.from.add("search");
    const query = clean(s.query);
    if (query) e.searches.push({ query, at: clean(s.created_at) });
    else e.searches.push({ query: "", at: clean(s.created_at) });
  }
  for (const c of input.census) {
    const slug = clean(c.slug);
    if (!slug) continue;
    const e = entry(slug);
    e.from.add("census");
    e.standing = clean(c.standing) || e.standing;
  }
  for (const c of input.candidates) {
    const slug = clean(c.slug);
    if (!slug) continue;
    const e = entry(slug);
    e.from.add("image-candidates");
    e.name = nameQuery(c) || e.name;
  }

  let excludedRetracted = 0;
  let retractedOutsideBackup = 0;
  const known = new Set<string>();
  for (const slug of bySlug.keys()) {
    if (input.retracted.has(slug)) { excludedRetracted++; if (!backup.has(slug)) retractedOutsideBackup++; continue; }
    known.add(slug);
  }

  const items: RebuildItem[] = [];
  for (const slug of [...known].sort()) {
    if (backup.has(slug)) continue;
    const e = bySlug.get(slug)!;
    const newestFirst = [...e.searches].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || 0).filter((s) => s.query);
    const distinct = [...new Set(newestFirst.map((s) => s.query))];
    let query: string, queryFrom: RebuildItem["queryFrom"];
    if (e.name) { query = e.name; queryFrom = "name"; }
    else if (distinct.length) { query = distinct[0]; queryFrom = "search"; }
    else { query = queryFromSlug(slug); queryFrom = "slug"; }
    const dated = e.searches.map((s) => s.at).filter((a) => Number.isFinite(Date.parse(a))).sort();
    items.push({
      slug, query, queryFrom,
      otherQueries: distinct.filter((q) => q !== query).slice(0, 3),
      searches: e.searches.length,
      lastSearched: dated.length ? dated[dated.length - 1] : null,
      previousStanding: e.standing,
      knownFrom: [...e.from].sort() as KnownFrom[],
    });
  }

  const named = new Set<string>([...known, ...backup]);
  const queryFromCounts = { name: 0, search: 0, slug: 0 };
  for (const i of items) queryFromCounts[i.queryFrom]++;
  return {
    items,
    knownTotal: known.size,
    restorableFromBackup: backup.size,
    excludedRetracted,
    unknownRemainder: Math.max(0, input.expectedRows - named.size - retractedOutsideBackup),
    queryFromCounts,
  };
}

/* ─── Cost model ─── */

export interface Rates {
  /** USD per million input tokens (Gemini 2.5 Flash, paid tier). */
  inputPerM: number;
  /** USD per million output tokens; thinking tokens are billed as output. */
  outputPerM: number;
  /** USD per 1,000 grounded prompts beyond the free daily allowance (Gemini 2.5 billing is per prompt). */
  groundedPer1000: number;
  /** Grounded prompts per day that cost nothing. */
  groundedFreePerDay: number;
  /** USD per Firecrawl credit, cheapest and dearest plan figures seen. */
  firecrawlPerCredit: { low: number; high: number };
}

export interface Scenario {
  /** Gemini calls per review (1 when the first answer is valid JSON; retries add calls). */
  calls: number;
  /** Extra input tokens per call: the INCI block, the prompt, and what grounding retrieves. */
  extraInputTokens: number;
  /** Thinking tokens per call, billed as output. */
  thinkingTokens: number;
  firecrawlCredits: number;
  firecrawlPerCredit: number;
  /** Whether grounded prompts are charged at the full rate (true) or sit inside the free allowance (false). */
  groundingBilled: boolean;
}

export interface CostInputs {
  reviews: number;
  /** Estimated tokens in the fixed system prompt (characters / 4 is the rule of thumb used). */
  systemPromptTokens: number;
  /** Estimated tokens in one finished review's JSON, measured from stored reviews. */
  outputTokens: number;
  rates: Rates;
  scenarios: { low: Scenario; typical: Scenario; high: Scenario };
}

export interface ScenarioCost {
  geminiCalls: number;
  tokensUsd: number;
  groundingUsd: number;
  /** What grounding would cost if the free daily allowance did not apply to the key in use. */
  groundingNoAllowanceUsd: number;
  firecrawlCredits: number;
  firecrawlUsd: number;
  totalUsd: number;
  perReviewUsd: number;
}

export function estimateCost(i: CostInputs): Record<"low" | "typical" | "high", ScenarioCost> {
  const one = (s: Scenario): ScenarioCost => {
    const calls = i.reviews * s.calls;
    const inputTokens = calls * (i.systemPromptTokens + s.extraInputTokens);
    const outputTokens = calls * (i.outputTokens + s.thinkingTokens);
    const tokensUsd = (inputTokens / 1e6) * i.rates.inputPerM + (outputTokens / 1e6) * i.rates.outputPerM;
    // Billed per grounded prompt. The free allowance is per day, so it is applied to the total only
    // when the run is spread over enough days; this is the worst case of a single day.
    const billedPrompts = s.groundingBilled ? Math.max(0, calls - i.rates.groundedFreePerDay) : 0;
    const groundingUsd = (billedPrompts / 1000) * i.rates.groundedPer1000;
    const groundingNoAllowanceUsd = (calls / 1000) * i.rates.groundedPer1000;
    const firecrawlCredits = i.reviews * s.firecrawlCredits;
    const firecrawlUsd = firecrawlCredits * s.firecrawlPerCredit;
    const totalUsd = tokensUsd + groundingUsd + firecrawlUsd;
    return { geminiCalls: calls, tokensUsd, groundingUsd, groundingNoAllowanceUsd, firecrawlCredits, firecrawlUsd, totalUsd, perReviewUsd: i.reviews ? totalUsd / i.reviews : 0 };
  };
  return { low: one(i.scenarios.low), typical: one(i.scenarios.typical), high: one(i.scenarios.high) };
}

/** Whole-number tokens from characters, using the usual four-characters-per-token rule of thumb. */
export const tokensFromChars = (chars: number): number => Math.round(chars / 4);
