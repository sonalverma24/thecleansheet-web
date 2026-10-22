/* Rules for scripts/restore-product-reviews.mts, which copies product_reviews from a restored
   Supabase project (a backup brought back to life elsewhere) into the production project after
   the production table was dropped and recreated empty.

   Pure: nothing here touches the network or the filesystem, so every rule is unit tested.
   What the rules protect:
     1. Nothing is overwritten by default. A row already in production (for example a review
        generated after the loss) is kept; --overwrite-existing is an explicit choice.
     2. A row whose requester no longer exists in production keeps its email but loses the user
        id, because requested_by_user_id is a foreign key to auth.users.
     3. A restored row is only counted as restored when every column reads back equal. */

/** The first eight are the columns of 20260716120000_product_review_repository.sql (the allow-list
    for what is copied); the requester pair is added by 20261011000000_product_reviews_requester.sql. */
export const CORE_COLUMNS = [
  "product_slug", "product_name", "brand", "tier", "image_url", "result", "rubric_rev", "reviewed_at",
] as const;
export const REQUESTER_COLUMNS = ["requested_by_user_id", "requested_by_email"] as const;
export const RESTORE_COLUMNS = [...CORE_COLUMNS, ...REQUESTER_COLUMNS] as const;

export type ReviewRow = Record<string, unknown>;

/** The project label used in confirmations: the project reference for a hosted Supabase URL,
    otherwise the host (so a local test stack can be confirmed too). */
export function projectLabel(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    const m = /^([a-z0-9]+)\.supabase\.co$/i.exec(u.hostname);
    return (m ? m[1] : u.host).toLowerCase();
  } catch {
    return "";
  }
}

/** Null when --confirm-project names the production project exactly; otherwise the reason not to write. */
export function checkConfirmation(productionUrl: string, confirm: string | undefined): string | null {
  const label = projectLabel(productionUrl);
  if (!label) return "the production URL is not a valid URL, so the project cannot be confirmed";
  if (!confirm?.trim()) return `--apply needs --confirm-project ${label}, typed out, to prove you mean this project`;
  if (confirm.trim().toLowerCase() !== label) return `--confirm-project does not match the production project in the env file (${label})`;
  return null;
}

export interface RowProblem { slug: string; problem: string }

/** Rows that cannot be restored are reported and left out; the rest are returned in order. */
export function validateRows(rows: ReviewRow[]): { valid: ReviewRow[]; problems: RowProblem[]; notReviews: string[] } {
  const valid: ReviewRow[] = [];
  const problems: RowProblem[] = [];
  const notReviews: string[] = [];
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const slug = typeof row.product_slug === "string" ? row.product_slug.trim() : "";
    if (!slug) { problems.push({ slug: `(row ${i})`, problem: "no product_slug" }); return; }
    if (seen.has(slug)) { problems.push({ slug, problem: "duplicate product_slug in the restored copy" }); return; }
    seen.add(slug);
    const result = row.result;
    if (!result || typeof result !== "object" || Array.isArray(result)) { problems.push({ slug, problem: "result is not a JSON object" }); return; }
    if ((result as { type?: unknown }).type !== "product-review") notReviews.push(slug);
    valid.push(row);
  });
  return { valid, problems, notReviews };
}

export interface ExistingRow { reviewed_at?: string | null }

export interface RestorePlan {
  insert: ReviewRow[];
  overwrite: ReviewRow[];
  /** Rows already in production that are left alone, with which side is newer. */
  keptExisting: { slug: string; productionNewer: boolean }[];
}

const time = (v: unknown): number => (typeof v === "string" ? Date.parse(v) : NaN);

export function planRestore(rows: ReviewRow[], existing: Map<string, ExistingRow>, overwriteExisting: boolean): RestorePlan {
  const plan: RestorePlan = { insert: [], overwrite: [], keptExisting: [] };
  for (const row of rows) {
    const slug = String(row.product_slug);
    const ex = existing.get(slug);
    if (!ex) { plan.insert.push(row); continue; }
    if (overwriteExisting) { plan.overwrite.push(row); continue; }
    const prod = time(ex.reviewed_at);
    const rest = time(row.reviewed_at);
    plan.keptExisting.push({ slug, productionNewer: Number.isFinite(prod) && Number.isFinite(rest) ? prod > rest : false });
  }
  return plan;
}

/** requested_by_user_id references auth.users; null it when that user is not in production.
    The email is kept. Returns new rows; the input is not mutated. */
export function dropUnknownUsers(rows: ReviewRow[], knownUserIds: Set<string>): { rows: ReviewRow[]; nulled: number } {
  let nulled = 0;
  const out = rows.map((r) => {
    const id = r.requested_by_user_id;
    if (typeof id === "string" && id && !knownUserIds.has(id)) { nulled++; return { ...r, requested_by_user_id: null }; }
    return r;
  });
  return { rows: out, nulled };
}

/** JSON with sorted keys, so two copies of the same document compare equal whatever the key order. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const o = value as Record<string, unknown>;
  return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(",")}}`;
}

function cellEqual(column: string, a: unknown, b: unknown): boolean {
  if (column === "reviewed_at") {
    const x = time(a), y = time(b);
    if (Number.isFinite(x) && Number.isFinite(y)) return x === y;
  }
  return stableStringify(a ?? null) === stableStringify(b ?? null);
}

export interface Comparison { missing: string[]; differing: { slug: string; columns: string[] }[] }

/** Compare what should be in production with what was read back, column by column. */
export function compareRows(expected: ReviewRow[], actual: Map<string, ReviewRow>, columns: readonly string[]): Comparison {
  const out: Comparison = { missing: [], differing: [] };
  for (const row of expected) {
    const slug = String(row.product_slug);
    const got = actual.get(slug);
    if (!got) { out.missing.push(slug); continue; }
    const bad = columns.filter((c) => !cellEqual(c, row[c], got[c]));
    if (bad.length) out.differing.push({ slug, columns: bad });
  }
  return out;
}

/** The runnable statements of the requester migration: everything before its optional backfill. */
export function requesterDdl(migrationText: string): string {
  const cut = migrationText.search(/^--\s*OPTIONAL backfill/im);
  return (cut === -1 ? migrationText : migrationText.slice(0, cut)).trim() + "\n";
}

/** Names of requester columns from a list of column names (a restored copy may predate them). */
export function hasRequesterColumns(columns: readonly string[]): boolean {
  return REQUESTER_COLUMNS.every((c) => columns.includes(c));
}

/* ─── Local backup file (reports/backup-pre-anchor-incidecoder.json) ───
   That file was written by scripts/reanchor-incidecoder.mts before it anchored 143 rows. Each entry
   keeps only product_slug, result, tier and rubric_rev, so the other core columns are derived from
   the stored review JSON. It was taken BEFORE anchoring, so these rows carry no inciEvidence, and it
   has no requester columns at all. */

export interface BackupEntry { product_slug: string; result: unknown; tier?: unknown; rubric_rev?: unknown }

/** The entries of a backup file: a JSON array, or an object with a `rows` array. */
export function parseBackup(json: unknown): BackupEntry[] {
  const list = Array.isArray(json)
    ? json
    : json && typeof json === "object" && Array.isArray((json as { rows?: unknown }).rows)
      ? (json as { rows: unknown[] }).rows
      : null;
  if (!list) throw new Error("the backup file is not an array of rows (or an object with a rows array)");
  return list.map((e, i) => {
    if (!e || typeof e !== "object" || Array.isArray(e)) throw new Error(`backup entry ${i} is not an object`);
    return e as BackupEntry;
  });
}

export interface DerivedRow { row: ReviewRow; omitted: string[] }

const nonEmpty = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

/** A product_reviews row from a backup entry. product_name, brand, image_url and reviewed_at come
    from the stored review JSON. A column that cannot be derived is left out (so the database default
    applies) and named in `omitted`; nothing is invented. */
export function rowFromBackupEntry(e: BackupEntry): DerivedRow {
  const review = ((e.result && typeof e.result === "object" ? (e.result as { review?: unknown }).review : undefined) ?? {}) as Record<string, unknown>;
  const row: ReviewRow = { product_slug: e.product_slug, result: e.result };
  const omitted: string[] = [];
  const put = (column: string, value: string | null) => { if (value === null) omitted.push(column); else row[column] = value; };
  put("tier", nonEmpty(e.tier));
  put("rubric_rev", nonEmpty(e.rubric_rev));
  put("product_name", nonEmpty(review.productName));
  put("brand", nonEmpty(review.brand));
  row.image_url = nonEmpty(review.imageUrl); // nullable: a product with no photo is a legitimate null
  const at = nonEmpty(review.reviewedAt);
  put("reviewed_at", at !== null && Number.isFinite(Date.parse(at)) ? at : null);
  return { row, omitted };
}
