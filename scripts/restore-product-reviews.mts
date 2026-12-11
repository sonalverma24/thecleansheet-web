/* Restore product_reviews into PRODUCTION from a restored Supabase project (a backup brought back
   to life as a separate project). Use after the production table was dropped and recreated empty.

   What it does
     - Reads product_reviews from the restored project with that project's service-role key.
     - Checks production first. If the requested_by_user_id / requested_by_email columns are
       missing it prints the exact SQL (the repo's requester migration: idempotent, no drop or
       delete) and refuses --apply. The API cannot run DDL, so a person runs that SQL in the
       production SQL editor; the script then verifies the columns exist.
     - Checks the requester columns are NOT readable with the public anon key (the migration
       revokes it). If they are, --apply is refused: restoring emails into a public column would leak them.
     - Keeps any row production already has (a review generated after the loss). Pass
       --overwrite-existing to replace them; their old core columns are saved to reports/ first.
     - Nulls requested_by_user_id when that user is not in production (it is a foreign key); the email stays.
     - Is a DRY RUN unless --apply is passed AND --confirm-project <production project ref> matches
       the production URL in the env file. The ref is shown in the dry run.
     - After writing, reads every restored row back from production and compares every column.

   Setup
     1. Restore the Supabase backup into a NEW project (Dashboard -> Database -> Backups, restore to
        a new project), never into production. Check the project ref in the dashboard URL.
     2. Put its URL and service-role key in a local file git ignores (.env* is ignored):
          .env.restore-source
            RESTORE_SUPABASE_URL=https://<restored-ref>.supabase.co
            RESTORE_SUPABASE_SERVICE_ROLE_KEY=<restored project's service-role key>
        Production is read from .env.local (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
        SUPABASE_SERVICE_ROLE_KEY). Neither file is merged into process.env.

   Local file mode (DRY RUN ONLY for now)
     --source-file reports/backup-pre-anchor-incidecoder.json reads the 143 full reviews saved before
     anchoring, with no restored project and no .env.restore-source. product_name, brand, image_url and
     reviewed_at are derived from each stored review; a column that cannot be derived is left out and
     counted. There are no requester columns in that file, and the rows carry no inciEvidence (the file
     predates anchoring), so re-run scripts/reanchor-incidecoder.mts after any restore from it.
     --apply is refused in this mode until someone enables it on purpose.

   Run (dry run first, then apply once the dry run reads right)
     npx tsx --tsconfig tsconfig.json scripts/restore-product-reviews.mts
     npx tsx --tsconfig tsconfig.json scripts/restore-product-reviews.mts --apply --confirm-project <production ref>

   Options: --source-env <file> (default .env.restore-source), --target-env <file> (default .env.local),
            --overwrite-existing, --source-file <backup.json> (dry run only)
   Exit code: 0 on success (a dry run exits 0 even when it reports a blocker), 1 when a guard refuses or any step fails. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { checkTarget, jwtClaims, pickColumns, projectRefFromUrl } from "@/lib/preview-seed";
import {
  CORE_COLUMNS, REQUESTER_COLUMNS, RESTORE_COLUMNS,
  checkConfirmation, compareRows, dropUnknownUsers, parseBackup, planRestore, projectLabel, requesterDdl, rowFromBackupEntry, validateRows,
  type ReviewRow,
} from "@/lib/review-restore";

const MIGRATION = "supabase/migrations/20261011000000_product_reviews_requester.sql";
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const overwrite = args.includes("--overwrite-existing");
const sourceFile = args.includes("--source-file") ? args[args.indexOf("--source-file") + 1] : undefined;
const flag = (name: string, fallback?: string) => {
  const i = args.indexOf(name);
  return i > -1 && args[i + 1] ? args[i + 1] : fallback;
};
const fail = (msg: string): never => { console.error(msg); process.exit(1); };
if (args.includes("--source-file") && !sourceFile) fail("--source-file needs a path to the backup JSON file.");
if (sourceFile && apply) fail("REFUSING: --apply from a local file (--source-file) is not enabled. This mode is a dry run only. Nothing was read or written.");

function loadEnv(path: string, what: string): Record<string, string | undefined> {
  const full = resolve(path);
  if (!existsSync(full)) fail(`${what} env file not found at ${full}`);
  if (full.startsWith(process.cwd() + "/")) {
    const ignored = spawnSync("git", ["check-ignore", "-q", full], { cwd: process.cwd() }).status === 0;
    if (!ignored) console.warn(`WARNING: ${path} is inside the repository and is NOT gitignored. Keys in it could be committed.`);
  }
  return parseEnv(readFileSync(full, "utf8")) as Record<string, string | undefined>;
}

const restoreEnv: Record<string, string | undefined> = sourceFile ? {} : loadEnv(flag("--source-env", ".env.restore-source")!, "Restored-project");
const prodEnv = loadEnv(flag("--target-env", ".env.local")!, "Production");
const restore = { url: restoreEnv.RESTORE_SUPABASE_URL ?? "", key: restoreEnv.RESTORE_SUPABASE_SERVICE_ROLE_KEY ?? "" };
const prod = {
  url: prodEnv.NEXT_PUBLIC_SUPABASE_URL ?? "",
  anon: prodEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  key: prodEnv.SUPABASE_SERVICE_ROLE_KEY ?? "",
};

// 1. The restored project must provably not be production, and production's own key must be its own.
const problems = sourceFile
  ? (prod.url.trim() ? [] : ["the production URL (NEXT_PUBLIC_SUPABASE_URL) is missing from the target env file"])
  : checkTarget({ url: prod.url, anonKey: prod.anon }, { url: restore.url, serviceKey: restore.key }, "restored");
if (!prod.key.trim()) problems.push("the production service-role key (SUPABASE_SERVICE_ROLE_KEY) is missing from the target env file");
else {
  const claims = jwtClaims(prod.key);
  const ref = projectRefFromUrl(prod.url);
  if (claims?.role && claims.role !== "service_role") problems.push(`the production key has the role "${claims.role}", not service_role`);
  if (ref && claims?.ref && ref !== claims.ref.toLowerCase()) problems.push("the production service-role key belongs to a different project than the production URL");
}
if (problems.length) {
  console.error("REFUSING to run. The restore setup is not safe:");
  for (const p of [...new Set(problems)]) console.error(`  - ${p}`);
  process.exit(1);
}
const prodLabel = projectLabel(prod.url);
const sourceLabel = sourceFile ? `local file ${sourceFile}` : `restored project ${projectLabel(restore.url)} (read-only here)`;
console.log(`${apply ? "APPLY" : "DRY RUN"}: ${sourceLabel} -> PRODUCTION ${prodLabel}`);
if (overwrite) console.log("--overwrite-existing is ON: rows production already has will be replaced.");

const auth = { auth: { persistSession: false, autoRefreshToken: false } };
type ReadResult = { rows: ReviewRow[]; error: { code?: string; message: string } | null };

async function readAll(db: SupabaseClient, columns: readonly string[], page: number): Promise<ReadResult> {
  const rows: ReviewRow[] = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await db.from("product_reviews").select(columns.join(", ")).order("product_slug").range(from, from + page - 1);
    if (error) return { rows, error };
    const batch = (data ?? []) as unknown as ReviewRow[];
    rows.push(...batch);
    if (batch.length < page) break;
  }
  return { rows, error: null };
}

// 2. Read the restored copy (or the local backup file). A copy that predates the requester columns is read without them.
let columnsRead: readonly string[] = RESTORE_COLUMNS;
let read: ReadResult;
let derivedOmissions: Record<string, number> = {};
if (sourceFile) {
  columnsRead = CORE_COLUMNS;
  if (!existsSync(resolve(sourceFile))) fail(`backup file not found at ${resolve(sourceFile)}`);
  let entries;
  try { entries = parseBackup(JSON.parse(readFileSync(resolve(sourceFile), "utf8"))); }
  catch (e) { fail(`could not read the backup file: ${(e as Error).message}`); }
  const rowsOut: ReviewRow[] = [];
  for (const entry of entries!) {
    const d = rowFromBackupEntry(entry);
    for (const c of d.omitted) derivedOmissions[c] = (derivedOmissions[c] ?? 0) + 1;
    rowsOut.push(d.row);
  }
  read = { rows: rowsOut, error: null };
  console.log("NOTE: this backup was taken before anchoring (rows carry no inciEvidence) and has no requester columns. Only the core columns are restored.");
} else {
  const restoredDb = createClient(restore.url, restore.key, auth);
  read = await readAll(restoredDb, RESTORE_COLUMNS, 100);
  if (read.error?.code === "42703") {
    columnsRead = CORE_COLUMNS;
    read = await readAll(restoredDb, CORE_COLUMNS, 100);
    console.log("NOTE: the restored copy has no requester columns (it predates them). Only the core columns will be restored.");
  }
}
if (read.error) fail(`read of the restored project failed: ${read.error.message}`);
const validated = validateRows(read.rows.map((r) => pickColumns(r, columnsRead)));
if (validated.valid.length === 0) fail(sourceFile ? "the backup file has no usable rows." : "the restored project has no usable product_reviews rows. Refusing to continue: an empty read usually means the wrong project or key.");

// 3. Production: table, requester columns, privacy lock, current rows.
const prodDb = createClient(prod.url, prod.key, auth);
const baseCheck = await prodDb.from("product_reviews").select("product_slug").limit(0);
if (baseCheck.error) {
  fail(`production has no readable product_reviews table (${baseCheck.error.code} ${baseCheck.error.message}).\n` +
    "Create it first with supabase/migrations/20260716120000_product_review_repository.sql, but ONLY if the table does not exist: that file begins with 'drop table if exists' and would delete an existing table.");
}
const missingColumns: string[] = [];
for (const c of REQUESTER_COLUMNS) {
  const r = await prodDb.from("product_reviews").select(c).limit(0);
  if (r.error?.code === "42703") missingColumns.push(c);
  else if (r.error) fail(`could not check column ${c} in production (${r.error.code} ${r.error.message})`);
}
const prodHasRequester = missingColumns.length === 0;

/** True when the public anon key can read the requester columns, or cannot be shown not to. */
async function requesterExposedToAnon(): Promise<{ exposed: boolean; detail: string }> {
  const anonDb = createClient(prod.url, prod.anon, auth);
  const r = await anonDb.from("product_reviews").select("requested_by_email").limit(0);
  if (!r.error) return { exposed: true, detail: "the anon key can read requested_by_email" };
  if (r.error.code === "42501") return { exposed: false, detail: "the anon key is denied the requester columns" };
  return { exposed: true, detail: `could not confirm the lock (${r.error.code} ${r.error.message})` };
}
const exposure = prodHasRequester ? await requesterExposedToAnon() : null;

const existing = new Map<string, { reviewed_at?: string | null }>();
{
  const ex = await readAll(prodDb, ["product_slug", "reviewed_at"], 1000);
  if (ex.error) fail(`read of production product_reviews failed: ${ex.error.message}`);
  for (const r of ex.rows) existing.set(String(r.product_slug), { reviewed_at: r.reviewed_at as string | null });
}

// 4. Production users, so a requester id that no longer exists does not break the foreign key.
let rows = validated.valid;
let nulledUsers = 0;
if (columnsRead.includes("requested_by_user_id") && rows.some((r) => r.requested_by_user_id)) {
  const known = new Set<string>();
  for (let page = 1; ; page++) {
    const { data, error } = await prodDb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`could not list production users: ${error.message}`);
    for (const u of data.users) known.add(u.id);
    if (data.users.length < 1000) break;
  }
  const dropped = dropUnknownUsers(rows, known);
  rows = dropped.rows;
  nulledUsers = dropped.nulled;
}

const plan = planRestore(rows, existing, overwrite);
const tiers: Record<string, number> = {};
const revs: Record<string, number> = {};
for (const r of rows) {
  tiers[String(r.tier)] = (tiers[String(r.tier)] ?? 0) + 1;
  revs[String(r.rubric_rev)] = (revs[String(r.rubric_rev)] ?? 0) + 1;
}
const withEmail = rows.filter((r) => typeof r.requested_by_email === "string" && r.requested_by_email).length;
console.log(`\n${sourceFile ? "backup file" : "restored copy"}: ${read.rows.length} rows read, ${rows.length} usable, ${validated.problems.length} unusable`);
if (sourceFile) console.log(`  columns derived from the stored review JSON; left to the database default (counts): ${Object.keys(derivedOmissions).length ? JSON.stringify(derivedOmissions) : "none"}`);
for (const p of validated.problems.slice(0, 10)) console.log(`  unusable: ${p.slug}: ${p.problem}`);
if (validated.notReviews.length) console.log(`  ${validated.notReviews.length} usable row(s) are not type "product-review" (kept): ${validated.notReviews.slice(0, 5).join(", ")}${validated.notReviews.length > 5 ? ", ..." : ""}`);
console.log(`  tiers: ${JSON.stringify(tiers)}`);
console.log(`  rubric revisions: ${JSON.stringify(revs)}`);
console.log(`  rows with a requester email: ${withEmail} (counted only, never printed)`);
console.log(`production now: ${existing.size} rows`);
console.log(`plan: insert ${plan.insert.length}; overwrite ${plan.overwrite.length}; keep production's version of ${plan.keptExisting.length}` +
  (plan.keptExisting.length ? ` (production newer in ${plan.keptExisting.filter((k) => k.productionNewer).length})` : ""));
if (nulledUsers) console.log(`  ${nulledUsers} requested_by_user_id value(s) set to null because that user is not in production (emails kept)`);

// 5. Blockers. A dry run reports them; --apply refuses.
const blockers: string[] = [];
const restoringRequester = columnsRead.includes("requested_by_email");
if (!restoringRequester && (!prodHasRequester || exposure?.exposed)) {
  // Nothing in this source touches the requester columns, so they cannot block it; they still need fixing for the app.
  console.log(`\nNOTE (not a blocker for this source): ${!prodHasRequester ? `production is missing ${missingColumns.join(", ")}` : exposure?.detail}. Fix it before restoring any source that has requester data.`);
} else if (!prodHasRequester) {
  blockers.push(`production is missing column(s): ${missingColumns.join(", ")}`);
  let ddl = "(see " + MIGRATION + ")";
  try { ddl = requesterDdl(readFileSync(MIGRATION, "utf8")); } catch { /* keep the pointer */ }
  console.log(`\nBLOCKER: production is missing ${missingColumns.join(", ")}.`);
  console.log(`Run this in the SQL editor of the project whose ref is ${prodLabel} (check the ref in the dashboard URL first).`);
  console.log("It is idempotent and does not drop or delete anything. Then run this script again.\n");
  console.log(ddl);
} else if (exposure?.exposed) {
  blockers.push(`requester columns are not locked away from the public key (${exposure.detail})`);
  console.log(`\nBLOCKER: ${exposure.detail}. Re-run the revoke and grant statements from ${MIGRATION} in project ${prodLabel}, then run this script again.`);
} else if (exposure) {
  console.log(`privacy check: ${exposure.detail}`);
}

if (!apply) {
  console.log(blockers.length ? "\nDry run only. --apply would be REFUSED until the blocker above is fixed." : "\nDry run only. Nothing was written.");
  if (sourceFile) console.log("Applying from a local file is not enabled yet; this mode only shows the plan.");
  else if (!blockers.length) console.log(`To write, run again with: --apply --confirm-project ${prodLabel}`);
  process.exit(0);
}

const confirmProblem = checkConfirmation(prod.url, flag("--confirm-project"));
if (confirmProblem) fail(`REFUSING to apply: ${confirmProblem}. Nothing was written.`);
if (blockers.length) fail(`REFUSING to apply: ${blockers.join("; ")}. Nothing was written.`);

// 6. Write.
const writeColumns = columnsRead.filter((c) => prodHasRequester || !(REQUESTER_COLUMNS as readonly string[]).includes(c));
if (plan.overwrite.length) {
  const olds = await readAll(prodDb, CORE_COLUMNS, 100);
  if (olds.error) fail(`could not back up the rows to be overwritten: ${olds.error.message}`);
  const slugs = new Set(plan.overwrite.map((r) => String(r.product_slug)));
  mkdirSync("reports", { recursive: true });
  const path = `reports/restore-overwritten-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(path, JSON.stringify(olds.rows.filter((r) => slugs.has(String(r.product_slug))), null, 2));
  console.log(`\nProduction's current version of ${slugs.size} row(s) to be replaced saved to ${path} (core columns only, no emails)`);
}
async function write(label: string, list: ReviewRow[], ignoreDuplicates: boolean) {
  for (let i = 0; i < list.length; i += 25) {
    const chunk = list.slice(i, i + 25).map((r) => pickColumns(r, writeColumns));
    const { error } = await prodDb.from("product_reviews").upsert(chunk, { onConflict: "product_slug", ignoreDuplicates });
    if (error) fail(`write of ${label} failed at row ${i}: ${error.message}. Rows before it were written; re-run to continue (existing rows are kept).`);
  }
  console.log(`wrote ${list.length} ${label} row(s)`);
}
await write("inserted", plan.insert, true);   // true: never replace a row that appeared since the plan was made
await write("overwritten", plan.overwrite, false);

// 7. Verify: count, then every restored column read back from production.
const expectedCount = existing.size + plan.insert.length;
const countRes = await prodDb.from("product_reviews").select("product_slug", { head: true, count: "exact" });
if (countRes.error) fail("could not count production rows after the write");
let ok = true;
console.log(`\nproduction now holds ${countRes.count} rows (expected at least ${expectedCount})`);
if ((countRes.count ?? 0) < expectedCount) { ok = false; console.error("COUNT MISMATCH: fewer rows than expected"); }

const written = [...plan.insert, ...plan.overwrite];
const actual = new Map<string, ReviewRow>();
for (let i = 0; i < written.length; i += 50) {
  const slugs = written.slice(i, i + 50).map((r) => String(r.product_slug));
  const { data, error } = await prodDb.from("product_reviews").select(writeColumns.join(", ")).in("product_slug", slugs);
  if (error) fail(`read-back failed: ${error.message}`);
  for (const r of (data ?? []) as unknown as ReviewRow[]) actual.set(String(r.product_slug), r);
}
const cmp = compareRows(written.map((r) => pickColumns(r, writeColumns)), actual, writeColumns);
console.log(`read-back: ${written.length - cmp.missing.length - cmp.differing.length} of ${written.length} restored rows match in every column`);
if (cmp.missing.length) { ok = false; console.error(`MISSING after write: ${cmp.missing.slice(0, 10).join(", ")}`); }
if (cmp.differing.length) { ok = false; for (const d of cmp.differing.slice(0, 10)) console.error(`DIFFERS: ${d.slug} (${d.columns.join(", ")})`); }

const after = prodHasRequester ? await requesterExposedToAnon() : null;
if (after?.exposed) { ok = false; console.error(`PRIVACY: ${after.detail}`); }
else if (after) console.log(`privacy check after the write: ${after.detail}`);

if (!ok) fail("\nFAILED: see the problems above. Production now holds a partial restore; re-running is safe (existing rows are kept).");
console.log("\nDone. Every restored row reads back identical, and the requester columns are not readable with the public key.");
