import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Nothing re-checks a stored analysis on its own, so shopper-facing copy must not promise that we will
// (owner, 2026-12-03: "We are checking again" and "We will update this page" stood on live Grey pages for weeks).
const PROMISE = /checking again|we are checking|we are verifying|still verifying|will update this page|we will update/i;

describe("analysis page copy makes no promise of a later re-check", () => {
  for (const file of ["src/lib/analyser-x/copy.ts", "src/lib/pills-page.ts"]) {
    it(file, () => {
      const text = readFileSync(resolve(process.cwd(), file), "utf8");
      // Only the per-rule copy lines ("gap.x": …) that print on stored analysis pages.
      const hits = text.split("\n").filter((l) => /^\s*"[a-z]+\.[a-z_0-9]+"\s*:/.test(l) && PROMISE.test(l));
      expect(hits).toEqual([]);
    });
  }
});
