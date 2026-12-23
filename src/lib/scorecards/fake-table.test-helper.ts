/* Test helper: a small stand-in for the scorecard table, enough of the query builder to run the real save code. */
export type Row = Record<string, unknown>;

export function fakeTable(db: { rows: Row[]; down: boolean }) {
  let op: "select" | "insert" | "update" | "delete" = "select";
  let values: Row = {};
  let single = false;
  let counting = false;
  let newest = "";
  const tests: ((r: Row) => boolean)[] = [];
  const run = () => {
    if (db.down) return { data: null, count: null, error: { message: "relation does not exist" } };
    if (op === "insert") {
      const row: Row = { id: crypto.randomUUID(), user_id: null, email: null, created_at: new Date().toISOString(), completed_at: null, call_requested_at: null, ...values };
      db.rows.push(row);
      return { data: single ? { ...row } : [{ ...row }], error: null };
    }
    const hit = db.rows.filter((r) => tests.every((t) => t(r)));
    if (op === "update") hit.forEach((r) => Object.assign(r, values));
    if (op === "delete") db.rows.splice(0, db.rows.length, ...db.rows.filter((r) => !hit.includes(r)));
    if (newest) hit.sort((a, b) => String(b[newest]).localeCompare(String(a[newest])));
    return counting ? { data: null, count: hit.length, error: null } : { data: hit.map((r) => ({ ...r })), error: null };
  };
  const q = {
    insert(v: Row) { op = "insert"; values = v; return q; },
    update(v: Row) { op = "update"; values = v; return q; },
    delete() { op = "delete"; return q; },
    select(_c?: string, o?: { head?: boolean }) { counting = !!o?.head; return q; },
    single() { single = true; return q; },
    order(k: string) { newest = k; return q; },
    limit() { return q; },
    eq(k: string, v: unknown) { tests.push((r) => r[k] === v); return q; },
    is(k: string, v: unknown) { tests.push((r) => r[k] === v); return q; },
    not(k: string, _o: string, v: unknown) { tests.push((r) => r[k] !== v); return q; },
    gte(k: string, v: string) { tests.push((r) => typeof r[k] === "string" && (r[k] as string) >= v); return q; },
    lt(k: string, v: string) { tests.push((r) => typeof r[k] === "string" && (r[k] as string) < v); return q; },
    then(ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) { return Promise.resolve(run()).then(ok, bad); },
  };
  return q;
}
