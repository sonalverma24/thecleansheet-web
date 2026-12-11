import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CORE_COLUMNS, REQUESTER_COLUMNS, RESTORE_COLUMNS,
  checkConfirmation, compareRows, dropUnknownUsers, hasRequesterColumns, planRestore,
  parseBackup, projectLabel, requesterDdl, rowFromBackupEntry, stableStringify, validateRows, type ReviewRow,
} from "@/lib/review-restore";

const row = (slug: string, over: ReviewRow = {}): ReviewRow => ({
  product_slug: slug, product_name: slug.toUpperCase(), brand: "B", tier: "approved", image_url: null,
  result: { type: "product-review", review: { productName: slug } }, rubric_rev: "r7",
  reviewed_at: "2026-10-01T10:00:00+00:00", requested_by_user_id: null, requested_by_email: null, ...over,
});

describe("projectLabel and checkConfirmation", () => {
  it("uses the project reference for a hosted URL and the host otherwise", () => {
    expect(projectLabel("https://AbCdEf.supabase.co/")).toBe("abcdef");
    expect(projectLabel("http://127.0.0.1:54321")).toBe("127.0.0.1:54321");
    expect(projectLabel("nope")).toBe("");
  });
  it("requires the confirmation to name the production project exactly", () => {
    const url = "https://prodref.supabase.co";
    expect(checkConfirmation(url, "prodref")).toBeNull();
    expect(checkConfirmation(url, " ProdRef ")).toBeNull();
    expect(checkConfirmation(url, undefined)).toMatch(/needs --confirm-project prodref/);
    expect(checkConfirmation(url, "")).toMatch(/needs --confirm-project/);
    expect(checkConfirmation(url, "otherref")).toMatch(/does not match/);
    expect(checkConfirmation("nope", "x")).toMatch(/not a valid URL/);
  });
});

describe("validateRows", () => {
  it("keeps good rows in order and reports the ones that cannot be restored", () => {
    const rows = [row("a"), row("b", { result: null }), row("a"), { product_name: "x" }, row("c", { result: [] }), row("d")];
    const out = validateRows(rows);
    expect(out.valid.map((r) => r.product_slug)).toEqual(["a", "d"]);
    expect(out.problems.map((p) => p.problem)).toEqual([
      "result is not a JSON object", "duplicate product_slug in the restored copy", "no product_slug", "result is not a JSON object",
    ]);
  });
  it("notes, but still keeps, a row that is not a product review", () => {
    const out = validateRows([row("a", { result: { type: "something-else" } })]);
    expect(out.valid).toHaveLength(1);
    expect(out.notReviews).toEqual(["a"]);
  });
});

describe("planRestore", () => {
  const existing = new Map([["b", { reviewed_at: "2026-10-05T00:00:00+00:00" }], ["c", { reviewed_at: "2026-09-01T00:00:00+00:00" }]]);
  const rows = [row("a"), row("b"), row("c")];
  it("inserts only what production lacks and keeps what it already has, saying which side is newer", () => {
    const p = planRestore(rows, existing, false);
    expect(p.insert.map((r) => r.product_slug)).toEqual(["a"]);
    expect(p.overwrite).toEqual([]);
    expect(p.keptExisting).toEqual([{ slug: "b", productionNewer: true }, { slug: "c", productionNewer: false }]);
  });
  it("overwrites existing rows only when asked", () => {
    const p = planRestore(rows, existing, true);
    expect(p.insert.map((r) => r.product_slug)).toEqual(["a"]);
    expect(p.overwrite.map((r) => r.product_slug)).toEqual(["b", "c"]);
    expect(p.keptExisting).toEqual([]);
  });
  it("does not call an unreadable date newer", () => {
    const p = planRestore([row("b", { reviewed_at: null })], existing, false);
    expect(p.keptExisting[0].productionNewer).toBe(false);
  });
});

describe("dropUnknownUsers", () => {
  it("nulls a user id that is not in production but keeps the email, without mutating the input", () => {
    const input = [row("a", { requested_by_user_id: "u1", requested_by_email: "asha@example.com" }), row("b", { requested_by_user_id: "u2" }), row("c")];
    const out = dropUnknownUsers(input, new Set(["u1"]));
    expect(out.nulled).toBe(1);
    expect(out.rows[0].requested_by_user_id).toBe("u1");
    expect(out.rows[1].requested_by_user_id).toBeNull();
    expect(out.rows[2].requested_by_user_id).toBeNull();
    expect(input[1].requested_by_user_id).toBe("u2");
    const kept = dropUnknownUsers([row("x", { requested_by_user_id: "gone", requested_by_email: "asha@example.com" })], new Set());
    expect(kept.rows[0].requested_by_email).toBe("asha@example.com");
  });
});

describe("stableStringify and compareRows", () => {
  it("ignores key order and tells different documents apart", () => {
    expect(stableStringify({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: null } })).toBe(stableStringify({ a: { c: null, d: [1, { y: 2, z: 1 }] }, b: 1 }));
    expect(stableStringify({ a: 1 })).not.toBe(stableStringify({ a: 2 }));
    expect(stableStringify([1, 2])).not.toBe(stableStringify([2, 1]));
  });
  it("reports a missing row and each differing column, and treats equal instants as equal", () => {
    const expected = [row("a"), row("b"), row("c")];
    const actual = new Map<string, ReviewRow>([
      ["a", row("a", { reviewed_at: "2026-10-01T10:00:00.000Z" })],
      ["b", row("b", { tier: "can-do-better", result: { type: "product-review", review: { productName: "CHANGED" } } })],
    ]);
    const c = compareRows(expected, actual, RESTORE_COLUMNS);
    expect(c.missing).toEqual(["c"]);
    expect(c.differing).toEqual([{ slug: "b", columns: ["tier", "result"] }]);
  });
  it("treats an absent requester value and null as the same", () => {
    const { requested_by_email: _drop, ...without } = row("a");
    expect(compareRows([row("a")], new Map([["a", without]]), RESTORE_COLUMNS)).toEqual({ missing: [], differing: [] });
  });
});

describe("requesterDdl and column lists", () => {
  it("returns only the runnable statements of the real migration, never the commented backfill", () => {
    const sql = requesterDdl(readFileSync("supabase/migrations/20261011000000_product_reviews_requester.sql", "utf8"));
    expect(sql).toMatch(/add column if not exists requested_by_user_id/);
    expect(sql).toMatch(/add column if not exists requested_by_email/);
    expect(sql).toMatch(/revoke select on public\.product_reviews from anon, authenticated/);
    expect(sql).toMatch(/grant select \(product_slug/);
    expect(sql).not.toMatch(/OPTIONAL backfill/);
    expect(sql).not.toMatch(/requested_by_email\s*=\s*u\.email/);
    // "on delete set null" is a foreign-key action, not a destructive statement, so match statements only.
    expect(sql).not.toMatch(/\bdrop\s+(table|column|index|policy|constraint)\b|\btruncate\b|\bdelete\s+from\b|\balter\s+table\s+\S+\s+drop\b/i);
  });
  it("grants the public roles every core column and none of the requester ones, matching the migration", () => {
    const sql = requesterDdl(readFileSync("supabase/migrations/20261011000000_product_reviews_requester.sql", "utf8"));
    const granted = /grant select \(([^)]*)\)/.exec(sql)![1].split(",").map((s) => s.trim());
    expect(granted.sort()).toEqual([...CORE_COLUMNS].sort());
    for (const c of REQUESTER_COLUMNS) expect(granted).not.toContain(c);
  });
  it("knows whether a column list carries the requester pair", () => {
    expect(hasRequesterColumns(RESTORE_COLUMNS)).toBe(true);
    expect(hasRequesterColumns(CORE_COLUMNS)).toBe(false);
  });
});

describe("backup file helpers", () => {
  const entry = {
    product_slug: "a", tier: "approved", rubric_rev: "r7",
    result: { type: "product-review", review: { productName: "Prod A", brand: "Brand A", imageUrl: "https://img.example/a.jpg", reviewedAt: "2026-09-01T10:00:00.000Z" } },
  };
  it("derives the missing core columns from the stored review", () => {
    const { row, omitted } = rowFromBackupEntry(entry);
    expect(row).toMatchObject({
      product_slug: "a", tier: "approved", rubric_rev: "r7", product_name: "Prod A", brand: "Brand A",
      image_url: "https://img.example/a.jpg", reviewed_at: "2026-09-01T10:00:00.000Z",
    });
    expect(row.result).toBe(entry.result);
    expect(omitted).toEqual([]);
    for (const c of REQUESTER_COLUMNS) expect(row).not.toHaveProperty(c);
  });
  it("leaves out, and names, any column it cannot derive instead of inventing one", () => {
    const { row, omitted } = rowFromBackupEntry({ product_slug: "b", result: { type: "product-review", review: { brand: "  ", reviewedAt: "not a date" } } });
    expect(omitted.sort()).toEqual(["brand", "product_name", "reviewed_at", "rubric_rev", "tier"]);
    expect(Object.keys(row).sort()).toEqual(["image_url", "product_slug", "result"]);
    expect(row.image_url).toBeNull();
  });
  it("tolerates a result with no review object", () => {
    expect(rowFromBackupEntry({ product_slug: "c", result: null }).omitted).toContain("product_name");
  });
  it("accepts an array or an object with rows, and rejects anything else", () => {
    expect(parseBackup([entry])).toHaveLength(1);
    expect(parseBackup({ rows: [entry, entry] })).toHaveLength(2);
    expect(() => parseBackup({ nope: 1 })).toThrow(/not an array/);
    expect(() => parseBackup("x")).toThrow(/not an array/);
    expect(() => parseBackup([entry, 5])).toThrow(/entry 1/);
  });
  it("produces rows that validateRows accepts", () => {
    const v = validateRows([rowFromBackupEntry(entry).row]);
    expect(v.problems).toEqual([]);
    expect(v.valid).toHaveLength(1);
  });
});
