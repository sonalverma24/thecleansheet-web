import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AREAS, QUESTIONS, ROUTING, SCORED, openingFor, parseAnswers, scoreReadiness, tierFor, type Answers } from "./brand-readiness";

const fill = (value: string, over: Answers = {}): Answers => ({
  ...Object.fromEntries(SCORED.map((q) => [q.id, value])),
  stage: "on-sale", reason: "trust", count: "one", ...over,
});

describe("scoreReadiness", () => {
  it("runs from 0 to 100", () => {
    expect(scoreReadiness(fill("no"))).toMatchObject({ overall: 0, tier: "building" });
    expect(scoreReadiness(fill("partly"))).toMatchObject({ overall: 50, tier: "closing" });
    expect(scoreReadiness(fill("yes"))).toMatchObject({ overall: 100, tier: "ready", gaps: [] });
  });

  it("weighs the five areas equally, however many questions each has", () => {
    for (const area of AREAS) {
      const over = Object.fromEntries(SCORED.filter((q) => q.area === area.id).map((q) => [q.id, "yes"]));
      expect(scoreReadiness(fill("no", over)).overall).toBe(20);
    }
  });

  it("changes tier at 40 and 75", () => {
    expect([0, 39, 40, 74, 75, 100].map(tierFor)).toEqual(["building", "building", "closing", "closing", "ready", "ready"]);
  });

  it("flags a missing legality check or safety assessment first, without changing the score", () => {
    const r = scoreReadiness(fill("yes", { safety: "no" }));
    expect(r.gaps[0]).toMatchObject({ id: "safety", priority: true });
    expect(r.overall).toBe(scoreReadiness(fill("yes", { micro: "no" })).overall);
    expect(scoreReadiness(fill("yes", { safety: "partly" })).gaps[0].priority).toBe(false);
  });

  it("never calls a file ready while an urgent gap is open", () => {
    const urgent = scoreReadiness(fill("yes", { legality: "no" }));
    expect(urgent.tier).toBe("ready");
    expect(openingFor(urgent)).toContain("before you apply");
    expect(openingFor(scoreReadiness(fill("yes")))).toContain("having it checked");
  });

  it("puts missing evidence before partial evidence, then follows the product's stage", () => {
    const over = { classification: "partly", surveillance: "no", stability: "no" };
    const ids = (stage: string) => scoreReadiness(fill("yes", { ...over, stage })).gaps.map((g) => g.id);
    expect(ids("on-sale")).toEqual(["surveillance", "stability", "classification"]);
    expect(ids("development")).toEqual(["stability", "surveillance", "classification"]);
  });

  it("ranks every question at every stage and has advice for every reason", () => {
    for (const { value: stage } of ROUTING[0].options) {
      const gaps = scoreReadiness(fill("no", { stage })).gaps;
      expect(new Set(gaps.slice(0, 3).map((g) => g.id))).toContain("legality");
      expect(gaps).toHaveLength(SCORED.length);
    }
    for (const { value: reason } of ROUTING[1].options) expect(scoreReadiness(fill("no", { reason })).advice).not.toBe("");
  });
});

describe("parseAnswers", () => {
  it("accepts a full set and drops anything else", () => {
    expect(parseAnswers({ ...fill("yes"), extra: "x" })).toEqual(fill("yes"));
  });
  it("refuses missing, unknown and malformed answers", () => {
    const partial = fill("yes");
    delete partial.gmp;
    expect(parseAnswers(partial)).toBeNull();
    expect(parseAnswers(fill("maybe"))).toBeNull();
    for (const bad of [null, "x", [], 3]) expect(parseAnswers(bad)).toBeNull();
  });
});

it("uses unique question ids and the gate names published on /for-brands", () => {
  expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  const page = readFileSync("src/app/for-brands/ForBrandsPage.tsx", "utf8");
  for (const gate of SCORED.flatMap((q) => q.gates)) expect(page).toContain(`'${gate}'`);
});
