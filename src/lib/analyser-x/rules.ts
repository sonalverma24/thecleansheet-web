/* ────────────────────────────────────────────────────────────────
   Analyser Version X1 · the rule registry

   One table of named rules. Each rule reads the context and returns findings; each
   finding names the rule, says whether it rests on code or on a model's judgement,
   and lists the facts it was derived from. The decision is built only from findings,
   so every pill can be explained rule by rule, and every rule can be counted, tested,
   mutated and audited by id.

   Strata run in order: medicinal, block, gap, caution, support, note.
──────────────────────────────────────────────────────────────── */

import { ambitionOf, formulaIsSound, isHedgedClaim, isUserPercentage, residualRisk, type Residual } from "./ladder";
import { claimFlags, isFairnessName } from "./claimflags";
import { AUDIENCE_RULES, BLOCKING_AUTHORITIES, CARCINOGEN_IARC_RE, DRUG_ACTIVES, FRAMEWORK_NOTES, HORMONE_DISRUPTORS_RED, MARINE_HARM_RED, MEDICINAL_FAMILIES, REGISTER_NAMES, REGULATOR_HOST, SPF_MINIMUM, STALE_DAYS } from "./kb";
import { AUTHORITIES, AUTHORITY_SHORT, shortList } from "./regulatory";
import { drugNoticeOf } from "@/lib/drug-signals";
import { lookupIngredient, rowLooksValid } from "@/lib/ingredient-db";
import { mayFinishEntryBefore } from "@/lib/inci-split-names";
import { UV_FILTERS, inciHas } from "@/data/analysis/ingredient-risk";
import { weakRows } from "./sections";
import { NAME_SEP } from "./tags";
import type { ClaimValue, Finding, Rule, RuleContext, Severity } from "./types";

const DAY_MS = 86_400_000;

/* ── helpers ───────────────────────────────────────────────────── */

const onRegulatorSite = (url?: string): boolean => {
  try { return !!url && REGULATOR_HOST.test(new URL(url).hostname); } catch { return false; }
};

const claimValues = (ctx: RuleContext): ClaimValue[] => ctx.claims.map((c) => c.value);

const fact = (ctx: RuleContext, ...extra: (string | undefined)[]): string[] =>
  [ctx.list.factId, ...extra].filter((x): x is string => !!x);

/** Percentage read from the product name next to an active ("Azelaic acid 20%"). Unknown is null, never "high enough". */
function concentrationFromName(name: string, active: RegExp): number | null {
  const near = new RegExp(`${active.source}[^%\\d]{0,25}(\\d{1,2}(?:\\.\\d+)?)\\s*%`, "i");
  const before = new RegExp(`(\\d{1,2}(?:\\.\\d+)?)\\s*%[^%]{0,25}${active.source}`, "i");
  const m = name.match(near) ?? name.match(before) ?? name.match(/(\d{1,2}(?:\.\d+)?)\s*%/);
  return m ? parseFloat(m[1]) : null;
}

export function drugActivesIn(inci: string[], productName: string): string[] {
  if (!inci.length) return [];
  const joined = inci.join(" · ");
  return DRUG_ACTIVES.filter((d) => {
    if (!d.re.test(joined)) return false;
    if (d.minConcentration == null) return true;
    const pct = concentrationFromName(productName, d.re);
    return pct != null && pct >= d.minConcentration;
  }).map((d) => d.name);
}

/** A claim that needs proof on the finished product: performance or clinical wording that is not puffery. A "% of users" figure does not: it is a gap note
    (note.user_percentage) and never moves the pill, whether the claim_gap caution or the claims_proportionate support is being asked. */
export function needsProof(c: ClaimValue, formulaSupports: boolean = false): boolean {
  if (c.emotional || c.corroborated === false || isUserPercentage(c.text)) return false;
  // "Helps with / supports" wording needs no test of its own when the ingredients support it; "repairs / treats / heals" do (owner decision, 2026-11-04).
  if (formulaSupports && isHedgedClaim(c.text)) return false;
  const a = ambitionOf(c.text, c.primaryType);
  return a === "performance" || a === "clinical";
}

/** Whether the formula supports what the claims say: the same test as support.formula_sound. Unknown formula points do not. */
export const formulaSupportsClaims = (ctx: RuleContext): boolean => formulaIsSound(ctx.profile.formulaPoints, ctx.profile.overreach);

export const residualOf = (c: ClaimValue): Residual => residualRisk(ambitionOf(c.text, c.primaryType), c.evidenceLevel);

/** How wide a claim's gap is, so the widest can lead a finding. */
const RESIDUAL_RANK: Record<Residual, number> = { low: 0, medium: 1, high: 2, "very-high": 3 };

const mk = (
  rule: Pick<Rule, "id" | "severity" | "origin" | "needsReliableList">,
  params: Finding["params"],
  derivedFrom: string[],
  extra: Partial<Finding> = {},
): Finding => ({
  ruleId: rule.id, severity: rule.severity, origin: rule.origin,
  needsReliableList: rule.needsReliableList === true, params, derivedFrom, ...extra,
});

function rule(def: Omit<Rule, "evaluate"> & { evaluate: (ctx: RuleContext, self: Rule) => Finding[] }): Rule {
  const r: Rule = { ...def, evaluate: (ctx) => def.evaluate(ctx, r) };
  return r;
}

/* ── medicinal ─────────────────────────────────────────────────── */

const medicinal: Rule[] = [
  rule({
    id: "med.drug_active", severity: "medicinal", origin: "code", needsReliableList: true, stratum: 10,
    evaluate: (ctx, self) => {
      const names = drugActivesIn(ctx.list.ingredients, ctx.profile.name);
      return names.length ? [mk(self, { active: names.join(", "), source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))] : [];
    },
  }),
  rule({
    id: "med.family", severity: "medicinal", origin: "code", stratum: 10,
    evaluate: (ctx, self) =>
      (MEDICINAL_FAMILIES as readonly string[]).includes(ctx.profile.family) ? [mk(self, { family: ctx.profile.family }, [])] : [],
  }),
  rule({
    id: "med.rx_text", severity: "medicinal", origin: "code", stratum: 10,
    evaluate: (ctx, self) => (ctx.signals.rxText || drugNoticeOf({ productName: ctx.profile.name })?.kind === "prescription-drug" ? [mk(self, {}, [])] : []),
  }),
  rule({
    // The only route that supports the word "licensed": an official register lists THIS product (matched by code).
    // The register's silence is never evidence, so there is no rule for absence.
    id: "med.register_listed", severity: "medicinal", origin: "code", stratum: 10,
    evaluate: (ctx, self) =>
      ctx.register.filter((r) => r.value.productMatches && r.trust >= 3 && onRegulatorSite(r.url)).slice(0, 1).map((r) =>
        mk(self, { register: REGISTER_NAMES[r.value.register] ?? r.value.register, identifier: r.value.identifier, product: r.value.productName, source: r.url, capturedAt: r.capturedAt }, [r.fact])),
  }),
];

/* ── blocks: verified problems only ────────────────────────────── */

const blocks: Rule[] = [
  rule({
    id: "block.prohibited", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    // Only an authority allowed to block can make this a block; an unattributed backstop name is kept, as today.
    evaluate: (ctx, self) =>
      (ctx.screen?.prohibited ?? [])
        .filter((p) => p.authorities.length === 0 || p.authorities.some((a) => (BLOCKING_AUTHORITIES as readonly string[]).includes(a)))
        .map((p) => mk(self, { ingredient: p.name, note: p.note, where: shortList(p.authorities), source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))),
  }),
  rule({
    id: "block.contradicted", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) =>
      claimFlags(claimValues(ctx), ctx.list.ingredients).contradicted.map((c) =>
        mk(self, { claim: c.claim, ingredient: c.ingredient, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx, ...ctx.claims.filter((x) => x.value.text === c.claim).map((x) => x.fact)))),
  }),
  rule({
    id: "block.fairness", severity: "block", origin: "code", stratum: 20,
    evaluate: (ctx, self) => {
      const out = claimFlags(claimValues(ctx), ctx.list.ingredients).fairness.map((t) =>
        mk(self, { claim: t }, ctx.claims.filter((x) => x.value.text === t).map((x) => x.fact)));
      // Where no verified claim says it but the product's own name does ("... Skin Whitening ..."), the name is the claim. Only when we know which product this is: a name
      // typed into a search is not the product's own.
      if (!out.length && !ctx.profile.identityFromTextOnly && isFairnessName(ctx.profile.name)) out.push(mk(self, { claim: ctx.profile.name }, []));
      return out;
    },
  }),
  rule({
    // A hormone disruptor the owner named (kb.ts: HORMONE_DISRUPTORS_RED). Legal at a permitted level, and still a Red (owner decision, 2026-11-04).
    id: "block.endocrine", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) =>
      (ctx.screen?.endocrine ?? [])
        .filter((e) => HORMONE_DISRUPTORS_RED.some((re) => re.test(e.name)))
        .map((e) => mk(self, { ingredient: e.name, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))),
  }),
  rule({
    // Octinoxate: a Red for harm to marine life (kb.ts: MARINE_HARM_RED). Matched on the list itself, not on the database's endocrine flag, which it no longer
    // carries (owner decision, 2026-11-04: never call it a hormone disruptor).
    id: "block.marine", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) => {
      const seen = new Set<string>();
      return ctx.list.ingredients
        .map((n) => { const r = lookupIngredient(n); return r && rowLooksValid(r) ? (r.INCI_Name || n) : n; })
        .filter((n) => MARINE_HARM_RED.some((re) => re.test(n)) && !seen.has(n.toLowerCase()) && !!seen.add(n.toLowerCase()))
        .map((n) => mk(self, { ingredient: n, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx)));
    },
  }),
  rule({
    // An ingredient the database itself places in IARC Group 1 or 2A (kb.ts: CARCINOGEN_IARC_RE).
    id: "block.carcinogen", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    // An ingredient already named as prohibited is that block, not a second one.
    evaluate: (ctx, self) =>
      ctx.list.ingredients
        .filter((n) => !(ctx.screen?.prohibited ?? []).some((p) => p.name.toLowerCase() === n.toLowerCase()))
        .filter((n) => { const r = lookupIngredient(n); return !!r && rowLooksValid(r) && CARCINOGEN_IARC_RE.test(r.IARC_Group || ""); })
        .map((n) => mk(self, { ingredient: n, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))),
  }),
  rule({
    // A strength the product itself states above a limit the EU or India sets: a banned percentage. Another regulator's limit stays a caution (caution.benchmark_gap).
    id: "block.over_limit", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) => {
      const b = ctx.benchmark;
      if (!b) return [];
      const out: Finding[] = [];
      for (const a of BLOCKING_AUTHORITIES) {
        for (const e of b.authorities[a].exceeded) {
          out.push(mk(self, { ingredient: e.name, limit: e.limit, declared: e.declared, authority: AUTHORITY_SHORT[a], source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx)));
        }
      }
      return out;
    },
  }),
  rule({
    // A sunscreen is sold on its SPF, which comes from UV filters. A list with none is a formula that cannot deliver the one thing it is for. Only when the name states an SPF.
    id: "block.no_uv_filter", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) =>
      ctx.profile.isSunscreen && ctx.profile.spf !== null && ctx.list.ingredients.length >= 3 && inciHas(ctx.list.ingredients.join(" | "), UV_FILTERS).length === 0
        ? [mk(self, { spf: ctx.profile.spf, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))]
        : [],
  }),
  rule({
    // Two or more of the five rows are weak (Concern). The Formula, Claims and Clarity rows are the analysis's own scores, so this rests on them; the owner chose that on 2026-11-04.
    // One weak row alone is Yellow. Ingredient safety is not counted here: a weak Ingredient safety row is already one of the blocks above.
    id: "block.rows", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) => {
      const s = ctx.sections;
      // With no claim at all there is nothing to rate, not a weak result: the Claims and Test rows are empty, and that is a gap in what was read (gap.claims_unreliable), not two failures.
      if (!s || !ctx.claims.length) return [];
      const weak = weakRows({ safety: null, formula: s.formula, claims: s.claims, tests: s.tests, clarity: s.clarity });
      return weak.length >= 2 ? [mk(self, { rowA: weak[0], rowB: weak[1] }, fact(ctx))] : [];
    },
  }),
  rule({
    id: "block.pillars", severity: "block", origin: "code", needsReliableList: true, stratum: 20,
    evaluate: (ctx, self) => {
      const failing = ctx.screen?.failingPillars ?? [];
      // Two failing pillars, at least one of which rests on a code-derived finding (not only the AI-set ASCI and regulatory text).
      const codeDerived = failing.some((p) => p.pillar !== "Standards & Compliance" || p.hardFail);
      return failing.length >= 2 && codeDerived
        ? [mk(self, { pillarA: failing[0].pillar, pillarB: failing[1].pillar }, fact(ctx))]
        : [];
    },
  }),
];

/* ── gaps: not enough to judge ─────────────────────────────────── */

const gaps: Rule[] = [
  rule({
    id: "gap.no_list", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => {
      if (ctx.list.ingredients.length >= 3) return [];
      const acquisitionFailure = ctx.acquisition?.pageFetched === false || (ctx.acquisition?.errors ?? []).some((e) => /page_failed|incidecoder_failed|fetch_failed/.test(e));
      return [mk(self, {}, [], { gapKind: acquisitionFailure ? "acquisition" : "disclosure" })];
    },
  }),
  rule({
    id: "gap.list_unreliable", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => {
      const n = ctx.list.ingredients.length;
      if (n < 3 || ctx.list.conflicting) return [];
      const l = ctx.list;
      // Trust 2 (a retailer page) is a caution, not a gap: see caution.list_trust_2.
      return l.trust <= 1 || (!l.reliable && l.trust >= 3) ? [mk(self, { source: l.source }, fact(ctx), { gapKind: "disclosure" })] : [];
    },
  }),
  rule({
    id: "gap.formula_conflict", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => (ctx.list.conflicting ? [mk(self, {}, fact(ctx), { gapKind: "disclosure" })] : []),
  }),
  rule({
    id: "gap.identity", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => (ctx.profile.identityFromTextOnly ? [mk(self, {}, [], { gapKind: "acquisition" })] : []),
  }),
  rule({
    id: "gap.acquisition", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => {
      const a = ctx.acquisition;
      if (!a) return [];
      return a.pageFetched === false || (a.grounded === false && a.pageFetched !== true)
        ? [mk(self, { errors: a.errors.join(", ") }, [], { gapKind: "acquisition" })]
        : [];
    },
  }),
  rule({
    id: "gap.claims_unreliable", severity: "gap", origin: "code", stratum: 30,
    evaluate: (ctx, self) => {
      const cs = claimValues(ctx);
      const corroborated = cs.filter((c) => c.corroborated !== false).length;
      const unexamined = cs.length === 0 && (ctx.acquisition?.pageFetched === false || ctx.acquisition?.claimsSourceRead === false);
      const bad = (cs.length >= 2 && corroborated / cs.length < 0.5) || unexamined;
      return bad ? [mk(self, { claims: cs.length, corroborated }, [], { gapKind: "acquisition" })] : [];
    },
  }),
];

/* ── cautions: meaningful considerations ───────────────────────── */

const cautions: Rule[] = [
  rule({
    id: "caution.soft_adverse", severity: "caution", origin: "code", needsReliableList: true, stratum: 40,
    evaluate: (ctx, self) =>
      (ctx.screen?.softAdverse ?? []).map((s) => mk(self, { label: s.label, detail: s.detail, pillar: s.pillar, ingredients: s.ingredients?.length ? s.ingredients.join(NAME_SEP) : undefined }, fact(ctx))),
  }),
  rule({
    id: "caution.audience", severity: "caution", origin: "code", stratum: 40,
    evaluate: (ctx, self) => {
      const out: Finding[] = [];
      for (const r of AUDIENCE_RULES) {
        if (!ctx.profile.audience.includes(r.audience)) continue;
        const hit = ctx.list.ingredients.find((n) => r.ingredient.test(n));
        if (hit) out.push(mk(self, { ingredient: hit, audience: r.audience, note: r.note, audienceRule: r.id, reviewed: r.reviewed }, fact(ctx)));
      }
      return out;
    },
  }),
  rule({
    id: "caution.catch_all", severity: "caution", origin: "code", stratum: 40,
    evaluate: (ctx, self) => {
      const entries = (ctx.screen?.catchAll ?? []).map((entry) => ({ entry, after: mayFinishEntryBefore(ctx.list.ingredients, entry) }));
      if (!entries.length) return [];
      // An entry that hides something leads. One that may only be the end of the name before it says so (`after`), and never that the brand left something out.
      const lead = entries.find((e) => !e.after) ?? entries[0];
      return [mk(self, { entry: lead.entry, count: entries.length, ...(lead.after ? { after: lead.after } : {}) }, fact(ctx))];
    },
  }),
  rule({
    id: "caution.claim_gap", severity: "caution", origin: "model", stratum: 40,
    evaluate: (ctx, self) => {
      const supports = formulaSupportsClaims(ctx);
      const short = ctx.claims.filter((c) => needsProof(c.value, supports) && residualOf(c.value) !== "low");
      if (!short.length) return [];
      // The widest gap leads, whatever order the claims were listed in; among equals the first listed wins.
      const worst = short.reduce((a, b) => (RESIDUAL_RANK[residualOf(b.value)] > RESIDUAL_RANK[residualOf(a.value)] ? b : a));
      // The finding is code-origin only when every short claim's level came from the ladder rather than a model.
      const fromLadder = short.every((c) => c.value.levelOrigin === "ladder");
      return [mk(self, { claim: worst.value.text, residual: residualOf(worst.value), count: short.length }, short.map((c) => c.fact), { origin: fromLadder ? "code" : "model" })];
    },
  }),
  rule({
    // The other half of block.contradicted. A block needs a claim whose source quote was verified, and almost no stored claim is (23 of 5,365 on 2026-10-29),
    // so a "Sulfate-free" or "Synthetic fragrance-free" claim sitting beside Sodium Laureth Sulfate or Fragrance (Parfum) in the product's own list was
    // invisible to the rating. Unverified, it cannot be a block; it is a caution, and it never says the claim is false, only that it is unchecked beside that entry.
    id: "caution.free_from_unverified", severity: "caution", origin: "code", needsReliableList: true, stratum: 40,
    evaluate: (ctx, self) => {
      if (!ctx.list.reliable) return [];
      const hits = claimFlags(claimValues(ctx), ctx.list.ingredients).unchecked;
      if (!hits.length) return [];
      const claims = [...new Set(hits.map((h) => h.claim))];
      return [mk(self, { claim: hits[0].claim, ingredient: hits[0].ingredient, count: claims.length, source: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx, ...ctx.claims.filter((x) => x.value.text === hits[0].claim).map((x) => x.fact)))];
    },
  }),
  rule({
    id: "caution.boundary", severity: "caution", origin: "model", stratum: 40,
    evaluate: (ctx, self) => {
      const b = claimFlags(claimValues(ctx), ctx.list.ingredients).boundary;
      return b.length ? [mk(self, { claim: b[0], count: b.length }, [])] : [];
    },
  }),
  rule({
    id: "caution.formula", severity: "caution", origin: "model", stratum: 40,
    evaluate: (ctx, self) => {
      const p = ctx.profile.formulaPoints;
      const weak = p !== null && (p < 8 || (ctx.profile.overreach && p < 11));
      return weak ? [mk(self, { points: p ?? undefined }, [])] : [];
    },
  }),
  rule({
    id: "caution.list_trust_2", severity: "caution", origin: "code", stratum: 40,
    evaluate: (ctx, self) => (ctx.list.ingredients.length >= 3 && ctx.list.trust === 2 && !ctx.list.conflicting ? [mk(self, {}, fact(ctx))] : []),
  }),
  rule({
    id: "caution.spf_low", severity: "caution", origin: "code", stratum: 40,
    evaluate: (ctx, self) =>
      ctx.profile.isSunscreen && ctx.profile.spf !== null && ctx.profile.spf < SPF_MINIMUM ? [mk(self, { spf: ctx.profile.spf }, [])] : [],
  }),
  rule({
    id: "caution.benchmark_gap", severity: "caution", origin: "code", needsReliableList: true, stratum: 40,
    // Another authority's prohibition (the EU and India already block), or a strength the product itself states above a limit.
    evaluate: (ctx, self) => {
      const b = ctx.benchmark;
      if (!b || !ctx.list.reliable) return [];
      const out: Finding[] = [];
      for (const a of AUTHORITIES) {
        const r = b.authorities[a];
        const blocks = (BLOCKING_AUTHORITIES as readonly string[]).includes(a);
        if (!blocks && r.prohibited.length) out.push(mk(self, { kind: "prohibited", authority: AUTHORITY_SHORT[a], ingredient: r.prohibited[0], count: r.prohibited.length }, fact(ctx)));
        if (r.exceeded.length) out.push(mk(self, { kind: "exceeded", authority: AUTHORITY_SHORT[a], ingredient: r.exceeded[0].name, limit: r.exceeded[0].limit, declared: r.exceeded[0].declared, count: r.exceeded.length }, fact(ctx)));
      }
      return out;
    },
  }),
];

/* ── supports: positive evidence ───────────────────────────────── */

const supports: Rule[] = [
  rule({
    id: "support.list_verified", severity: "support", origin: "code", stratum: 50,
    evaluate: (ctx, self) =>
      ctx.list.reliable ? [mk(self, { source: ctx.list.source, url: ctx.list.url, capturedAt: ctx.list.capturedAt }, fact(ctx))] : [],
  }),
  rule({
    id: "support.safety_clear", severity: "support", origin: "code", needsReliableList: true, stratum: 50,
    evaluate: (ctx, self) => {
      const s = ctx.screen;
      // "Clear" is a statement about the ingredients our screen checked: none of them is prohibited or softly adverse (decision X42). How many it
      // checked is said separately (note.screen_partial) and sets the confidence; it does not decide the pill. At least one must have been checked.
      return ctx.list.reliable && s && s.total > 0 && s.recognised > 0 && s.prohibited.length === 0 && s.softAdverse.length === 0
        ? [mk(self, { total: s.total, recognised: s.recognised }, fact(ctx))]
        : [];
    },
  }),
  rule({
    id: "support.claims_proportionate", severity: "support", origin: "code", stratum: 50,
    evaluate: (ctx, self) => {
      // Complementary to caution.claim_gap: every claim that needs proof has residual risk "low".
      // Not asserted when the claims themselves are unreliable (gap.claims_unreliable).
      const cs = claimValues(ctx);
      const share = cs.length ? cs.filter((c) => c.corroborated !== false).length / cs.length : 1;
      if (ctx.acquisition?.pageFetched === false || ctx.acquisition?.claimsSourceRead === false || (cs.length >= 2 && share < 0.5)) return [];
      const needing = ctx.claims.filter((c) => needsProof(c.value, formulaSupportsClaims(ctx)));
      const ok = needing.every((c) => residualOf(c.value) === "low");
      return ok ? [mk(self, { checked: needing.length }, needing.map((c) => c.fact))] : [];
    },
  }),
  rule({
    id: "support.formula_sound", severity: "support", origin: "model", stratum: 50,
    evaluate: (ctx, self) => {
      const p = ctx.profile.formulaPoints;
      return p !== null && p >= 8 && !(ctx.profile.overreach && p < 11) ? [mk(self, { points: p }, [])] : [];
    },
  }),
];

/* ── notes: shown, never downgrade ─────────────────────────────── */

const notes: Rule[] = [
  rule({
    // Coverage is a fact about OUR reference file, not about the product, so it never moves the pill (decision X42). It is shown, it lowers the
    // confidence (decision.ts) and it is listed under Gaps, and that is all. Fewer than half recognised lowers the confidence to Low.
    id: "note.screen_partial", severity: "note", origin: "code", stratum: 60,
    evaluate: (ctx, self) => {
      const s = ctx.screen;
      if (!s || ctx.list.ingredients.length < 3 || s.unresolved.length === 0) return [];
      return [mk(self, { n: s.unresolved.length, total: s.total, recognised: s.recognised, names: s.unresolved.slice(0, 3).join(", ") }, fact(ctx))];
    },
  }),
  rule({
    // A "% of users" figure says how people felt, not what a test measured, so it never moves the pill (owner decision, 2026-10-29). When no sample size,
    // duration or method is public for it (below level 6 of the ladder) it is shown and listed under Gaps, and that is all.
    id: "note.user_percentage", severity: "note", origin: "model", stratum: 60,
    evaluate: (ctx, self) => {
      const open = ctx.claims.filter((c) => !c.value.emotional && c.value.corroborated !== false && isUserPercentage(c.value.text) && c.value.evidenceLevel < 6);
      return open.length ? [mk(self, { claim: open[0].value.text, count: open.length }, open.map((c) => c.fact))] : [];
    },
  }),
  rule({
    id: "note.endocrine", severity: "note", origin: "code", needsReliableList: true, stratum: 60,
    // An ingredient that is already a Red (block.endocrine) is not repeated here as "legal at its permitted level".
    evaluate: (ctx, self) => (ctx.screen?.endocrine ?? []).filter((e) => !HORMONE_DISRUPTORS_RED.some((re) => re.test(e.name))).map((e) => mk(self, { ingredient: e.name, note: e.note }, fact(ctx))),
  }),
  rule({
    // Age never makes a product a worse buying choice; it makes the evidence older. We say when it was last checked.
    id: "note.freshness", severity: "note", origin: "code", stratum: 60,
    evaluate: (ctx, self) => {
      const age = (Date.parse(ctx.now) - Date.parse(ctx.profile.analysedAt)) / DAY_MS;
      return Number.isFinite(age) && age > STALE_DAYS ? [mk(self, { checkedAt: ctx.profile.analysedAt, days: Math.round(age) }, [])] : [];
    },
  }),
  rule({
    id: "note.restricted_unverified", severity: "note", origin: "code", stratum: 60,
    // Restricted is not a finding. It is a thing we could not check from public information.
    evaluate: (ctx, self) => {
      const b = ctx.benchmark;
      if (!b || !ctx.list.reliable) return [];
      for (const a of AUTHORITIES) {
        if (b.authorities[a].unverifiable.length) {
          const all = new Set(AUTHORITIES.flatMap((x) => b.authorities[x].unverifiable));
          return [mk(self, { why: "strength", authority: AUTHORITY_SHORT[a], ingredient: b.authorities[a].unverifiable[0], count: all.size }, fact(ctx))];
        }
      }
      for (const a of AUTHORITIES) {
        if (b.authorities[a].lowConfidence.length) return [mk(self, { why: "source", authority: AUTHORITY_SHORT[a], ingredient: b.authorities[a].lowConfidence[0], count: 1 }, fact(ctx))];
      }
      return [];
    },
  }),
  rule({
    id: "note.framework_differs", severity: "note", origin: "code", stratum: 60,
    // The same product type can be a cosmetic in one market and a drug in another (Part 16 of the specification).
    evaluate: (ctx, self) => {
      const text = `${ctx.profile.name} ${ctx.profile.category}`;
      const hit = FRAMEWORK_NOTES.find((f) => (f.id === "fw.sunscreen" && ctx.profile.isSunscreen) || f.test.test(text));
      if (!hit) return [];
      const detail = hit.elsewhere.map((e) => `in ${AUTHORITY_SHORT[e.authority]} it is regulated ${e.as}`).join("; ");
      return [mk(self, { detail, framework: hit.id, reviewed: hit.reviewed }, [])];
    },
  }),
  rule({
    id: "note.retinoid", severity: "note", origin: "code", stratum: 60,
    evaluate: (ctx, self) => {
      const hit = ctx.list.ingredients.find((n) => /\b(retinol|retinal|retinaldehyde|retinyl|tretinoin|adapalene)\b/i.test(n));
      return hit && !ctx.profile.isRinseOff && ctx.profile.isFacial ? [mk(self, { ingredient: hit }, fact(ctx))] : [];
    },
  }),
];

export const RULES: Rule[] = [...medicinal, ...blocks, ...gaps, ...cautions, ...supports, ...notes];

export const RULE_IDS: string[] = RULES.map((r) => r.id);

const ORDER: Record<Severity, number> = { medicinal: 0, block: 1, gap: 2, caution: 3, support: 4, note: 5 };

/** Run every rule. Output order is stable: severity, then rule id, then parameters. */
export function evaluate(ctx: RuleContext, rules: Rule[] = RULES): Finding[] {
  const out = [...rules].sort((a, b) => a.stratum - b.stratum || (a.id < b.id ? -1 : 1)).flatMap((r) => r.evaluate(ctx));
  return out.sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || (a.ruleId < b.ruleId ? -1 : a.ruleId > b.ruleId ? 1 : JSON.stringify(a.params) < JSON.stringify(b.params) ? -1 : 1));
}
