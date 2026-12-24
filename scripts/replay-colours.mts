/* READ-ONLY replay of every stored analysis through the page's own path (pillsFor), from an export file.
 * No network, no database, no model; it writes only the JSON report you name.
 *
 * Run: npx tsx --tsconfig tsconfig.json scripts/replay-colours.mts <export.json> <out.json>
 * Run it once on main and once on a branch, then compare the two reports with --diff:
 *      npx tsx --tsconfig tsconfig.json scripts/replay-colours.mts --diff <before.json> <after.json> */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pillsFor } from "@/lib/pills-for-review";
import { reviewSections } from "@/lib/analyser-x";
import { claimEvidencePct, claimsAtShownLevel } from "@/lib/claim-verdict";
import type { DerivedVerdict, ProductReview } from "@/lib/product-review-types";

const args = process.argv.slice(2);
const NOW = "2026-12-01T12:00:00.000Z";

type Line = { slug: string; name: string; key: string; label: string; adminColour: string | null; rows: Record<string, string | null>; scores: Record<string, number | null>; claims: { total: number; shown: number; supported: number; ingredient: number; needProof: number; unsupported: number }; reasons: string[] };

if (args[0] === "--diff") {
  const a = JSON.parse(readFileSync(resolve(args[1]), "utf8")) as Line[];
  const b = new Map((JSON.parse(readFileSync(resolve(args[2]), "utf8")) as Line[]).map((l) => [l.slug, l]));
  const count = (ls: Line[]) => ls.reduce<Record<string, number>>((m, l) => ((m[l.label] = (m[l.label] ?? 0) + 1), m), {});
  console.log("before", count(a)); console.log("after ", count([...b.values()]));
  const moved = a.filter((l) => b.get(l.slug) && b.get(l.slug)!.label !== l.label);
  console.log(`\n${moved.length} of ${a.length} change colour:`);
  for (const l of moved) { const n = b.get(l.slug)!; console.log(`  ${l.label.padEnd(16)} -> ${n.label.padEnd(16)} ${l.name}\n      claims ${l.rows.claims}->${n.rows.claims}  shown ${n.claims.supported}/${n.claims.shown} supported${l.adminColour ? `  (admin colour ${l.adminColour} still overrides)` : ""}\n      ${n.reasons.join(" | ").slice(0, 220)}`); }
  process.exit(0);
}

const [file, out] = args;
if (!file || !out) throw new Error("usage: replay-colours.mts <export.json> <out.json>");
type Row = { product_slug: string; product_name: string; result?: { type?: string; review?: ProductReview; verdict?: DerivedVerdict } };
const parsed = JSON.parse(readFileSync(resolve(file), "utf8")) as { rows?: Row[] } | Row[];
const rows = (Array.isArray(parsed) ? parsed : parsed.rows ?? []).filter((r) => r.result?.type === "product-review" && r.result.review && r.result.verdict);

const lines: Line[] = [];
for (const r of rows) {
  const review = r.result!.review!;
  try {
    const { model, product } = pillsFor(review, r.result!.verdict!, NOW);
    const pct = claimEvidencePct(review);
    const sec = reviewSections({ ...review, claimMap: claimsAtShownLevel(review) }, pct);
    const cs = product.claimsCheck ?? [];
    const sup = cs.filter((c) => c.decision === "Publicly supported").length;
    const ing = cs.filter((c) => c.decision === "Ingredient-supported").length;
    const uns = cs.filter((c) => c.decision === "Not publicly supported").length;
    const m = model as unknown as { decision: { key: string; label: string; reasons: { text: string }[] } };
    lines.push({
      slug: r.product_slug, name: r.product_name, key: m.decision.key, label: m.decision.label,
      adminColour: (review as unknown as { adminEdits?: { colour?: string } }).adminEdits?.colour ?? null,
      rows: { formula: sec.formula, claims: sec.claims, claimsPct: pct === null ? null : String(pct), tests: sec.tests, clarity: sec.clarity },
      scores: { formulaLogic: review.scores?.formulaLogic ?? null, claimEvidence: review.scores?.claimEvidence ?? null, claimClarity: review.scores?.claimClarity ?? null },
      claims: { total: review.claimMap?.length ?? 0, shown: cs.length, supported: sup, ingredient: ing, needProof: cs.length - sup - ing - uns, unsupported: uns },
      reasons: m.decision.reasons.map((x) => x.text),
    });
  } catch (e) { console.error(`skip ${r.product_slug}: ${e instanceof Error ? e.message : e}`); }
}
writeFileSync(resolve(out), JSON.stringify(lines, null, 1));
console.log(`${lines.length} of ${rows.length} replayed -> ${out}`);
