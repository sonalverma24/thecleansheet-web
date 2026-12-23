/* List the reviews lost with the product_reviews table that a local backup cannot restore, with the
   text to feed the review pipeline for each, and estimate what regenerating them would cost.

   READ-ONLY. The only database access is one SELECT of product_reviews' sibling table
   product_searches (query, product_slug, created_at; no user ids), with the production service-role
   key. Nothing is written to any database. The output file holds search text and slugs, no emails or
   user ids.

   Sources of "which products existed" (a slug survives in more than one place):
     - product_searches in production (the search log: the text people typed and the slug it produced)
     - reports/verifier-census.json (the census's per-review standing, a baseline to compare a rebuild with)
     - reports/image-candidates.json (brand and product name for 34 products)
   The 143 slugs in reports/backup-pre-anchor-incidecoder.json are restorable exactly (see
   scripts/restore-product-reviews.mts --source-file), so they are excluded from the rebuild list.

   The cost is an ESTIMATE from stated assumptions, shown as a low / typical / high range. It is not
   measured: the stored reviews carry no record of what they cost.

   Run: npx tsx --tsconfig tsconfig.json scripts/rebuild-list.mts
   Options: --backup <file>, --census <file>, --images <file>, --out <file>, --target-env <file> (default .env.local),
            --expected <rows> (default 418: the row count read just before the table was lost) */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { PRODUCT_REVIEW_SYSTEM_PROMPT } from "@/lib/product-review-context";
import { RETRACTED_SLUGS } from "@/lib/product-review-engine";
import { parseBackup } from "@/lib/review-restore";
import {
  buildRebuildPlan, estimateCost, tokensFromChars,
  type CensusEntry, type CostInputs, type NamedCandidate, type SearchRow,
} from "@/lib/rebuild-list";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => { const i = args.indexOf(name); return i > -1 && args[i + 1] ? args[i + 1] : fallback; };
const fail = (m: string): never => { console.error(m); process.exit(1); };

const readJson = (path: string, what: string): unknown => {
  const full = resolve(path);
  if (!existsSync(full)) fail(`${what} not found at ${full}`);
  try { return JSON.parse(readFileSync(full, "utf8")); } catch (e) { return fail(`${what} is not valid JSON: ${(e as Error).message}`); }
};

// Local sources.
const backup = parseBackup(readJson(flag("--backup", "reports/backup-pre-anchor-incidecoder.json"), "backup file"));
const censusJson = readJson(flag("--census", "reports/verifier-census.json"), "census report") as { perReview?: CensusEntry[] };
const imagesJson = readJson(flag("--images", "reports/image-candidates.json"), "image candidates report") as { candidates?: NamedCandidate[] };
const expectedRows = Number(flag("--expected", "418"));
if (!Number.isInteger(expectedRows) || expectedRows < 0) fail("--expected must be a whole number");

// The one database read: the search log, without user ids.
const envPath = resolve(flag("--target-env", ".env.local"));
if (!existsSync(envPath)) fail(`env file not found at ${envPath}`);
const env = parseEnv(readFileSync(envPath, "utf8")) as Record<string, string | undefined>;
const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!supabaseUrl || !serviceKey) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are needed in the env file to read product_searches.");
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const searches: SearchRow[] = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("product_searches").select("query, product_slug, created_at").order("created_at").range(from, from + 999);
  if (error) fail(`read of product_searches failed: ${error.message}`);
  searches.push(...((data ?? []) as SearchRow[]));
  if ((data ?? []).length < 1000) break;
}

const plan = buildRebuildPlan({
  backupSlugs: backup.map((b) => String(b.product_slug)),
  searches,
  census: censusJson.perReview ?? [],
  candidates: imagesJson.candidates ?? [],
  retracted: RETRACTED_SLUGS,
  expectedRows,
});

/* ─── Cost: assumptions, each one stated ───
   Rates as published when this was written (Gemini 2.5 Flash paid tier; Firecrawl plan prices vary by
   source). Check ai.google.dev/gemini-api/docs/pricing and firecrawl.dev/pricing before budgeting. */
const RATES = {
  inputPerM: 0.30,
  outputPerM: 2.50,
  groundedPer1000: 35,
  groundedFreePerDay: 1500,
  firecrawlPerCredit: { low: 0.001, high: 0.0032 },
};
// Measured: the system prompt, and the size of a finished review, from the 143 stored reviews in the backup.
const systemPromptTokens = tokensFromChars(PRODUCT_REVIEW_SYSTEM_PROMPT.length);
const reviewChars = backup.map((b) => {
  const review = (b.result as { review?: unknown } | null)?.review;
  return review ? JSON.stringify(review).length : 0;
}).filter((n) => n > 0);
const meanReviewChars = reviewChars.length ? reviewChars.reduce((s, n) => s + n, 0) / reviewChars.length : 22000;
const outputTokens = tokensFromChars(meanReviewChars);
/* Firecrawl credits per review, from the image-source mix recorded on 180 stored reviews: INCIDecoder
   photo, Amazon (via the free Jina reader), a pasted page and a manual photo cost 0; a Nykaa hit costs
   1; the retailer web search costs 2 + up to 8 scraped pages, plus the Nykaa attempt (12); a product that
   ends with no photo spends the same 12. 20 Nykaa, 17 search, 34 none of 180 gives (20*1 + 17*12 + 34*12) / 180. */
const typicalFirecrawl = Math.round(((20 * 1 + 17 * 12 + 34 * 12) / 180) * 10) / 10;
const cost: CostInputs = {
  reviews: plan.items.length,
  systemPromptTokens,
  outputTokens,
  rates: RATES,
  scenarios: {
    low: { calls: 1, extraInputTokens: 4000, thinkingTokens: 500, firecrawlCredits: 0, firecrawlPerCredit: RATES.firecrawlPerCredit.low, groundingBilled: false },
    typical: { calls: 1.5, extraInputTokens: 8000, thinkingTokens: 2000, firecrawlCredits: typicalFirecrawl, firecrawlPerCredit: 0.002, groundingBilled: false },
    high: { calls: 3, extraInputTokens: 14000, thinkingTokens: 6000, firecrawlCredits: 12, firecrawlPerCredit: RATES.firecrawlPerCredit.high, groundingBilled: true },
  },
};
const estimate = estimateCost(cost);
const usd = (n: number) => `$${n < 10 ? n.toFixed(2) : Math.round(n)}`;

const assumptions = [
  `system prompt ~${systemPromptTokens} tokens (characters / 4); a finished review ~${outputTokens} tokens (mean of ${reviewChars.length} stored reviews / 4)`,
  "extra input per call (INCI block, prompt, what grounding retrieves): 4k low, 8k typical, 14k high. Not measured.",
  "thinking tokens per call, billed as output: 0.5k low, 2k typical, 6k high. Not measured.",
  "Gemini calls per review: 1 low, 1.5 typical, 3 high (invalid JSON retries the call; transient errors retry up to 4 times).",
  `Firecrawl credits per review: 0 low, ${typicalFirecrawl} typical (from the stored image-source mix), 12 high. Plan price per credit is uncertain: $${RATES.firecrawlPerCredit.low} to $${RATES.firecrawlPerCredit.high}.`,
  "Grounding is billed per prompt at $35 per 1,000 beyond a free 1,500 a day. Every scenario here stays inside that allowance, so the totals count it as free. If the allowance does not apply to your key (a free-tier key has its own, lower daily limits), add the 'if grounding is billed' figure shown below.",
  "INCIDecoder, Amazon image search and the marketplace listing reads go through the free Jina reader and cost nothing here.",
  "Time is not measured. Assume roughly 1 to 3 minutes per review; three in parallel gives " +
    `${Math.round((plan.items.length * 1) / 3 / 60 * 10) / 10} to ${Math.round((plan.items.length * 3) / 3 / 60 * 10) / 10} hours.`,
];

const out = {
  generatedAt: new Date().toISOString(),
  note: "Search text and slugs only. No emails or user ids. A rebuild produces NEW reviews: standings and scores can differ from the originals.",
  expectedRows,
  summary: {
    restorableFromBackup: plan.restorableFromBackup,
    toRebuild: plan.items.length,
    knownTotal: plan.knownTotal,
    unknownRemainder: plan.unknownRemainder,
    excludedRetracted: plan.excludedRetracted,
    queryFromCounts: plan.queryFromCounts,
  },
  cost: { assumptions, estimate },
  items: plan.items,
};
const outPath = resolve(flag("--out", "reports/rebuild-list.json"));
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(out, null, 2));

console.log(`Rows expected before the loss: ${expectedRows}`);
console.log(`  restorable exactly from the local backup .......... ${plan.restorableFromBackup}`);
console.log(`  named by a source, to rebuild ..................... ${plan.items.length}`);
console.log(`  named by no source at all (a floor) ............... ${plan.unknownRemainder}`);
if (plan.excludedRetracted) console.log(`  retracted slugs left out .......................... ${plan.excludedRetracted}`);
console.log(`Query text for the ${plan.items.length} to rebuild: stored product name ${plan.queryFromCounts.name}, a user's search ${plan.queryFromCounts.search}, rebuilt from the slug ${plan.queryFromCounts.slug} (weakest)`);
const withStanding = plan.items.filter((i) => i.previousStanding).length;
console.log(`Previous standing known for ${withStanding} of them, so a rebuild can be compared with it.`);
console.log(`\nEstimated cost to regenerate ${plan.items.length} reviews (an estimate; ranges, not a quote):`);
for (const k of ["low", "typical", "high"] as const) {
  const e = estimate[k];
  console.log(`  ${k.padEnd(8)} ${usd(e.totalUsd).padStart(6)} total, ${usd(e.perReviewUsd)} each | Gemini calls ${Math.round(e.geminiCalls)}, tokens ${usd(e.tokensUsd)}, grounding ${usd(e.groundingUsd)}, Firecrawl ${Math.round(e.firecrawlCredits)} credits ${usd(e.firecrawlUsd)}`);
}
console.log(`  If grounding were billed on every call (no free allowance): add ${usd(estimate.low.groundingNoAllowanceUsd)} low, ${usd(estimate.typical.groundingNoAllowanceUsd)} typical, ${usd(estimate.high.groundingNoAllowanceUsd)} high.`);
console.log("\nAssumptions:");
for (const a of assumptions) console.log(`  - ${a}`);
console.log(`\nWrote ${outPath}. Nothing was written to any database.`);
