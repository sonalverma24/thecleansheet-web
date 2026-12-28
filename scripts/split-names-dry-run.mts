/* Read-only: what the split-name check would change on stored analyses. It never writes to the database.
     npx tsx --tsconfig tsconfig.json scripts/split-names-dry-run.mts --env <.env.local> [--page <slug>=<url>]... [--ask-model]
   Without --ask-model no paid call is made: every pair is taken as "same" so the proof step can be seen on its own. --ask-model makes one short Gemini call per listed product. */
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";
import type { ProductReview } from "@/lib/product-review-types";

const argv = process.argv.slice(2);
const values = (k: string) => argv.flatMap((a, i) => (a === k && argv[i + 1] ? [argv[i + 1]] : []));
const [envPath] = values("--env");
if (!envPath) throw new Error("--env <file> is required");
const env = parseEnv(readFileSync(envPath, "utf8"));
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new Error("Missing the public database address or key");
const askModel = argv.includes("--ask-model");
if (askModel) process.env.GOOGLE_AI_API_KEY = env.GOOGLE_AI_API_KEY;
const pagesOf = new Map<string, string[]>();
for (const v of values("--page")) { const at = v.indexOf("="); pagesOf.set(v.slice(0, at), [...(pagesOf.get(v.slice(0, at)) ?? []), v.slice(at + 1)]); }

const { joinReads, joinSplitNames, splitCandidates } = await import("@/lib/inci-split-names");
const { splitNameProof } = await import("@/lib/split-name-proof");
const { decideReview } = await import("@/lib/analyser-x");
const { askShort } = await import("@/lib/gemini");
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const now = new Date().toISOString();
const show = (r: ProductReview) => { const d = decideReview(r, now).decision; return `${d.label} | ${d.reasons.find((x) => x.ruleId === "caution.catch_all")?.text ?? "no unnamed entry"}`; };

let seen = 0;
for (let from = 0; ; from += 50) {
  const { data, error } = await db.from("product_reviews").select("product_slug, result").order("product_slug").range(from, from + 49);
  if (error) throw error;
  for (const row of data) {
    const review = (row.result as { review?: ProductReview } | null)?.review;
    if (!review?.inciIngredients?.length) continue;
    seen++;
    const candidates = splitCandidates(review.inciIngredients);
    if (!candidates.length) continue;
    const urls = [...(pagesOf.get(row.product_slug) ?? []), ...(review.productPageUrl ? [review.productPageUrl] : []), ...(review.inciEvidence?.alternatives ?? []).map((a) => a.source)];
    const ask = askModel ? askShort : async () => JSON.stringify({ answers: candidates.map((_, i) => ({ pair: i + 1, verdict: "same" })) });
    const pages = await splitNameProof(urls, review.brand, review.productName);
    let answer = "";
    const r = await joinSplitNames(review.inciIngredients, async (s, p) => (answer = await ask(s, p)), async () => pages);
    const after: ProductReview = { ...review, inciIngredients: r.ingredients, ingredientReads: joinReads(review.ingredientReads ?? [], r.joined) };
    console.log(`\n${row.product_slug}\n  pairs:  ${candidates.map((c) => `${c.left} + ${c.right}`).join("; ")}${askModel ? `\n  model:  ${answer.replace(/\s+/g, " ") || "no answer"}` : ""}\n  proof pages read: ${pages.map((p) => p.source).join(", ") || "none"}\n  joined: ${r.joined.map((j) => `${j.name} (${j.source})`).join("; ") || "nothing"}\n  before: ${review.inciIngredients.length} entries | ${show(review)}\n  after:  ${r.ingredients.length} entries | ${show(after)}`);
  }
  if (data.length < 50) break;
}
console.log(`\n${seen} stored lists checked. Nothing was written.`);
