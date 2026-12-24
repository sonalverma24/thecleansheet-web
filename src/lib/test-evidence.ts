/* ────────────────────────────────────────────────────────────────
   Claims that only a test, a certificate or the ingredient list can settle: SPF, PA, UVA/UVB, blue light, "in-vivo tested", non-comedogenic,
   dermatologically tested, vegan, cruelty-free, pregnancy. Pure.

   Before 2026-12-24 every one of these read "Needs proof" with one stock sentence, whatever the analysis had found: Dot & Key's sunscreen, with a CCFT
   report measuring SPF 71.38, read the same as one with no test at all, and "In-Vivo Tested" was supported beside an "SPF 50" that was not.

   Three strengths, read from the analysis's own notes:
     report  a result, a named lab, a test standard or a study number for THIS product. Supports the claim.
     stated  the brand says it was tested in vivo, and shows nothing. Counts as supported, with a "Report needed" flag beside it (owner decision, 2026-12-24).
     none    nothing, or the notes only reason from the ingredients.
   SPF and PA are different tests (ISO 24444 measures SPF; ISO 24442 and 24443 measure UVA), so each needs its own.
──────────────────────────────────────────────────────────────── */

import type { ClaimAnalysis, ProductReview } from "@/lib/product-review-types";
import type { ClaimsCheckItem } from "@/data/brands/types";
import { COMEDOGENIC, inciHas } from "@/data/analysis/ingredient-risk";

/** Whether "the brand says it was tested in vivo", with no report, lab or result shown, counts as supported (always with the flag). */
export const STATED_TEST_COUNTS = true;

type Strength = "report" | "stated" | "none";

/** A clause that says something is missing, assumed or about another product is not evidence. */
const NOT_EVIDENCE = /\b(?:no|not|never|without|lacks?|requires?|implying|implies|assumed|theoretically|typically|standard (?:claim|spf|regulatory|high)|similar product|other (?:product|variant)|some \w+ spf)\b|n't\b/i;
const LAB = /\b(CCFT(?: Laborator(?:y|ies))?|Mascot Spincontrol|Cliantha(?: Research)?|Eurofins(?: Dermscan)?|Dermscan|Princeton Consumer Research|Advanced Science Laboratories|MS Clinical Research|L['’]OR[ÉE]AL RECHERCHE ET INNOVATION)\b/i;
const STANDARD = /\bISO\s?244(?:42|43|44)\b|\bIS\s?17[48]94\b|\bCOLIPA\b/i;
const REPORT = /\b(?:reports?|certificate|stud(?:y|ies)|measured|quantified results?|test(?:ing)? documentation|clinical results)\b/i;
const IN_VIVO = /\bin[- ]?vivo\b/i;
/** The brand saying the finished product was tested. TrueSPF is Plum's name for its own SPF testing. */
const SAYS_TESTED = /\bin[- ]?vivo\b|\btruespf test|\bfinished[- ]product test references\b/i;
const PA = /\bPA\s?(?:rating:?\s?)?\+|\bUVA-?PF\b|\bUVA (?:stud(?:y|ies)|tests?|testing)\b|\bPPD\b|\bcritical wavelength\b|\bISO\s?2444[23]\b/i;
const SPF = /\bSPF\b|\bISO\s?24444\b|\bIS\s?17[48]94\b|\bsun protection\b/i;
const MEASURED_SPF = /\bSPF(?: value obtained)?(?:\s+of|:)?\s*(\d{2,3}\.\d+)/i;

/** The note in clauses, without citation marks, dropping those that say something is missing. "Pvt. Ltd." does not end one. */
function clauses(text: string): string[] {
  return text
    .replace(/\[cite:[^\]]*\]/gi, "").replace(/\bNos?\b[.:]*\s*(?=[A-Z/-]*\d)/g, "number ").replace(/\b(Pvt|Ltd|Inc)\./g, "$1")
    .split(/[.;]\s+|[.;]$|,?\s+\b(?:though|although|but|while|however|whereas)\b,?\s*/i)
    .map((c) => c.replace(/,?\s*\b(?:indicating|suggesting)\b.*$/i, "").trim()).filter((c) => c && !NOT_EVIDENCE.test(c));
}

interface Found { strength: Strength; lab?: string; value?: number }
const RANK: Record<Strength, number> = { none: 0, stated: 1, report: 2 };

/** The best evidence the whole analysis holds that `about` was tested on this product. One claim's note often holds the test for another. */
function testOf(review: ProductReview, about: RegExp): Found {
  let best: Found = { strength: "none" };
  let lab: string | undefined;
  let value: number | undefined;
  for (const c of review.claimMap ?? []) {
    if (c.evidenceLevel < 4) continue;
    const parts = clauses(`${c.evidenceNote ?? ""}. ${c.text}`);
    const labHere = parts.map((p) => p.match(LAB)?.[1]).find(Boolean);
    for (const part of parts) {
      const inVivo = SAYS_TESTED.test(part);
      // "Brand cites in-vivo testing" under "SPF 50 PA++++" is about that claim. It can show the SPF was tested; for the PA it is only the brand's word.
      const byContext = !about.test(part) && inVivo && (about.test(c.text) || (about !== IN_VIVO && /\buv[ab]\b/i.test(c.text)));
      if (!(about.test(part) || byContext) || !(inVivo || STANDARD.test(part) || LAB.test(part) || REPORT.test(part))) continue;
      const measured = part.match(MEASURED_SPF);
      const isReport = LAB.test(part) || !!measured || (REPORT.test(part) && (inVivo || STANDARD.test(part))) || /\bstudy (?:no|number)/i.test(part) || (STANDARD.test(part) && /\bconfirm|\bas per\b|\breported\b/i.test(part));
      const strength: Strength = isReport && !(byContext && about === PA) ? "report" : inVivo ? "stated" : "none";
      if (strength === "report") { lab ??= labHere; if (measured) value ??= Number(measured[1]); }
      if (RANK[strength] > RANK[best.strength]) best = { strength };
    }
  }
  return { ...best, lab, value };
}

const by = (lab?: string): string => (lab ? ` by ${/recherche/i.test(lab) ? "L’Oréal’s own lab" : lab.replace(/LABORATORIES/, "Laboratories")}` : "");
const item = (claim: string, decision: ClaimsCheckItem["decision"], evidenceStatus: ClaimsCheckItem["evidenceStatus"], note: string): ClaimsCheckItem => ({ claim, decision, evidenceStatus, note, settled: true });
const supported = (claim: string, note: string) => item(claim, "Publicly supported", "Evidence visible", note);
const unproven = (claim: string, note: string, mentioned = false) => item(claim, "Needs proof", mentioned ? "Mentioned only" : "Missing", note);
const stated = (claim: string, note: string): ClaimsCheckItem => (STATED_TEST_COUNTS ? { ...item(claim, "Publicly supported", "Mentioned only", note), flag: "Report needed" } : unproven(claim, note, true));

function spfItem(claim: string, review: ProductReview): ClaimsCheckItem {
  const t = testOf(review, SPF);
  const label = Number(claim.match(/\bSPF\s*(\d+)/i)?.[1] ?? 0);
  if (t.strength === "report" && t.value !== undefined && t.value < label) return unproven(claim, `A test${by(t.lab)} measured SPF ${t.value}, lower than the ${label} on the label.`, true);
  if (t.strength === "report") return supported(claim, t.value !== undefined ? `A test${by(t.lab)} measured SPF ${t.value}.` : `A test${by(t.lab)} supports its SPF.`);
  if (t.strength === "stated") return stated(claim, "The brand says it was tested in vivo (on people’s skin). We found no report, lab name or measured SPF.");
  return unproven(claim, "We found no SPF test on this product. An ingredient list can’t show how high the SPF is.");
}

function paItem(claim: string, review: ProductReview): ClaimsCheckItem {
  const t = testOf(review, PA);
  if (t.strength === "report") return supported(claim, `A test${by(t.lab)} covers its UVA protection.`);
  // Two different grades cannot both be right, so neither is ticked on the brand's word.
  const grades = new Set((review.claimMap ?? []).map((c) => c.text.match(PA_VALUE)?.[1].length).filter(Boolean));
  if (t.strength === "stated" && grades.size > 1) return unproven(claim, "The brand gives more than one PA rating for this product, and we found no report that settles it.", true);
  if (t.strength === "stated") return stated(claim, "The brand says it was tested in vivo. We found no report or result for its UVA protection.");
  return unproven(claim, "We found no UVA test on this product. PA is a separate test from SPF.");
}

function uvItem(claim: string, review: ProductReview): ClaimsCheckItem {
  const spf = testOf(review, SPF).strength;
  const pa = testOf(review, PA).strength;
  if (spf === "report" && pa === "report") return supported(claim, "Tests cover both its SPF (UVB) and its UVA protection.");
  // Both halves need something: a tick for "UVA and UVB" on an SPF statement alone would contradict the PA line above it.
  if (spf === "report" && pa === "stated") return stated(claim, "A test supports its SPF (UVB). The brand says its UVA protection was tested, but we found no report.");
  if (spf !== "none" && pa !== "none") return stated(claim, "The brand says it was tested. We found no report or result.");
  if (spf !== "none") return unproven(claim, `${spf === "report" ? "A test supports its SPF (UVB)" : "The brand says its SPF (UVB) was tested"}. We found no UVA test.`, true);
  return unproven(claim, "We found no UVA or UVB test on this product.");
}

const BEYOND_UV = /\bblue[- ]?light\b|\bvisible light\b|\binfra-?red\b|\bIR(?:-?A)?\b|\bHEV\b/i;
const beyondName = (t: string): string => (/blue|\bHEV\b/i.test(t) ? "blue light" : /visible/i.test(t) ? "visible light" : "infrared");
function beyondItem(claim: string, c: ClaimAnalysis): ClaimsCheckItem {
  const tested = c.evidenceLevel >= 4 && clauses(c.evidenceNote ?? "").some((p) => /blue|visible|infra|\bIR\b/i.test(p) && LAB.test(p));
  if (tested) return supported(claim, "The brand names an outside lab for this test.");
  const denied = /does not cover blue light|no visible or blue light/i.test(c.evidenceNote ?? "");
  return unproven(claim, `SPF and PA tests don’t measure this, and we found no other test.${denied ? " One outside analysis says it isn’t covered." : ""}`);
}

const SPF_VALUE = /\bSPF\s*(\d+(?:\.\d+)?)\s*(\+*)/i;
const PA_VALUE = /\bPA\s*(?:rating:?\s*)?(\++)/i;
/** Words that add nothing once the SPF and PA have their own lines. */
const SUN_FILLER = /\b(?:spf|pa|ppd|uv[ab]?|ultra|very|high|broad|spectrum|sun|sunscreens?|sunblock|protects?|protection|protector|provides?|offers?|gives?|shields?|against|from|harmful|rays?|in|vivo|vitro|tested|with|and|for|of|the|your|skin|formulation|formula|advanced|powered|efficacy|active|physical|ensuring|levels|which|claim|rating|\d+)\b|[^a-z\s]/gi;

const COMEDO = /\bnon[- ]?comedogenic\b/i;
/** "Dermatologically tested" in every spelling brands use, and the allergy and eye versions of the same claim. */
const DERM = /\b(?:derma?t?(?:ologist|ologically|ology)?|allergy|ophthalmolog(?:ist|ically))[ -](?:(?:and|&) ophthalmologically )?(?:recommended\/)?tested\b|\btested by dermatologists\b|\bdermatologically evaluated\b/i;
const ETHICAL = /\bvegan\b|\bcruelty[- ]?free\b/i;
const PREGNANCY = /\bpregnancy[- ]safe\b|\bpregnancy tested\b|\bpregnan\w*(?:\/lactation)?:?\s*safe\b|\bsafe (?:for|during|in) pregnancy\b|\bsuitable (?:for|during) pregnancy\b|\b(?:safe|suitable|gentle|ok(?:ay)?)\b.*\b(?:pregnant|lactating|breast-?feeding|nursing)\b/i;
const UV_CLAIM = /\bbroad[- ]spectrum\b|\buva\b/i;
/** A promise to protect from UVA or UVB, however it is worded: "Protects against both UVA & UVB radiations" is the same claim as "Broad spectrum". */
const UV_PROMISE = /\bbroad[- ]spectrum\b|\buv[ab]\s*protection\b|\b(?:protect\w*|shield\w*|defen[cs]\w*|defend\w*|guard\w*|block\w*|tackle\w*)\b.*\buv[ab]\b|\buv[ab]\b.*\bprotect\w*/i;
/** A claim that only says a test was done: "In-Vivo Tested". */
const BARE_IN_VIVO = /^\W*(?:clinically validated through )?in[- ]?vivo(?:\s*(?:&|and)\s*in[- ]?vitro)?(?: tested| testing)?\W*$/i;
/** Other promises in the same sentence, which a list with no pore-clogging ingredient does not settle. */
const MORE_THAN_PORES = /dermat|hypoallergenic|sensitive|breakout|irritat|\bsafe\b|all skin|acne|tested|hydrat|glow/i;

const short = (t: string): string => (t.length > 90 ? t.slice(0, 90).replace(/\s+\S*$/, "") + "…" : t);
const joinAnd = (xs: string[]): string => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const cleanNote = (n: string): string => n.replace(/\s*\[cite:[^\]]*\]/gi, "").trim();

/** The analysis's note on a pore-clogging test of this product, from any of its claims, or null. "Does not clog pores" is a result, not a gap. */
function poreTest(review: ProductReview): string | null {
  const hit = (review.claimMap ?? []).find((c) => c.evidenceLevel >= 5 && COMEDO.test(c.text) &&
    clauses((c.evidenceNote ?? "").replace(/\b(?:does|did) not (?:clog|cause)\b/gi, "avoids clogging")).some((p) => /\bclinical(?:ly)? test\w*|\d+ (?:subjects|volunteers|participants)|\bstudy (?:no|ref)|non-comedogenic(?:ity)?['’]? (?:tests?|report)\b/i.test(p)));
  return hit ? cleanNote(hit.evidenceNote) : null;
}

function comedogenicItem(c: ClaimAnalysis, review: ProductReview, ingredients: string[], fullList: boolean): ClaimsCheckItem {
  const claim = short(c.text);
  const tested = poreTest(review);
  if (tested) return supported(claim, tested);
  if (!fullList) return unproven(claim, "We found no test, and no complete ingredient list to check.");
  const hits = ingredients.filter((n) => inciHas(n, COMEDOGENIC).length > 0);
  if (hits.length) return unproven(claim, `Its ingredient list has ${joinAnd(hits.slice(0, 3))}, commonly rated pore-clogging. We found no test on the finished product.`, true);
  if (MORE_THAN_PORES.test(c.text)) return unproven(claim, "The brand says this. We found no test report or result.", true);
  return item(claim, "Ingredient-supported", "Ingredient-level only", "None of the common pore-clogging ingredients we check for is on its list. No test on the finished product was found.");
}

/** What a claim says besides its SPF and PA, tidied. A claim with a second SPF figure ("SPF 51.3 even after 40 minutes") is quoted whole: cutting one out would misquote it. */
function restOf(text: string): string {
  const cut = text.replace(SPF_VALUE, " ").replace(PA_VALUE, " ");
  if (SPF_VALUE.test(cut)) return text;
  return cut.replace(/\(\s*[,&\s]*/g, "(").replace(/\(\)/g, " ").replace(/\b(?:and|&)\s*(?=[:,.|)])/gi, " ").replace(/\s+/g, " ").replace(/\s+([,.:)])/g, "$1")
    .replace(/^[\s,.:;&+|—–-]+|[\s,:;&+|—–-]+$/g, "");
}

/** The lines the page shows for a claim of these kinds, or null when the claim is not one. A claim giving both an SPF and a PA becomes one line for each. */
export function specialistItems(c: ClaimAnalysis, review: ProductReview, ingredients: string[], fullList: boolean): (ClaimsCheckItem | { rest: string })[] | null {
  const text = c.text;
  const claim = short(text);
  const contradicted = c.riskLevel === "red-flag" || c.drugBoundaryRisk;
  if (PREGNANCY.test(text)) return [unproven(claim, "This needs evidence on this product in pregnancy, and we found none.")];

  const spf = text.match(SPF_VALUE);
  const pa = text.match(PA_VALUE);
  if (spf && pa) {
    const out: (ClaimsCheckItem | { rest: string })[] = [spfItem(`SPF ${spf[1]}${spf[2]}`, review), paItem(`PA${pa[1]}`, review)];
    if (BEYOND_UV.test(text)) out.push(beyondItem(`${claim} (the ${beyondName(text)} part)`, c));
    const rest = restOf(text);
    if (rest.replace(SUN_FILLER, " ").split(/\s+/).filter((w) => w.length > 2).length >= 2) out.push(UV_CLAIM.test(rest) ? uvItem(short(rest), review) : { rest });
    return out;
  }
  if (spf) return [spfItem(claim, review)];
  if (pa) return [paItem(claim, review)];
  if (UV_CLAIM.test(text) && BEYOND_UV.test(text)) return [uvItem(`${claim} (the UVA and UVB part)`, review), beyondItem(`${claim} (the ${beyondName(text)} part)`, c)];
  if (/\bhighest uva rating\b/i.test(text)) return [paItem(claim, review)];
  if (UV_PROMISE.test(text)) return [uvItem(claim, review)];
  if (BARE_IN_VIVO.test(text)) {
    const t = testOf(review, IN_VIVO);
    return [t.strength === "report" ? supported(claim, `The brand shows results of a test on people’s skin${by(t.lab)}.`) : stated(claim, "The brand says this. We found no report, lab name or result.")];
  }
  if (contradicted) return null;
  if (COMEDO.test(text)) return [comedogenicItem(c, review, ingredients, fullList)];
  if (DERM.test(text)) {
    const shown = clauses(c.evidenceNote ?? "").some((p) => (c.evidenceLevel >= 4 && LAB.test(p)) || (c.evidenceLevel >= 5 && /certificate|protocol|patch test/i.test(p)));
    return [shown ? supported(claim, cleanNote(c.evidenceNote)) : unproven(claim, "The brand says this. We found no report, lab name or number of people tested.", true)];
  }
  if (ETHICAL.test(text)) {
    const shown = c.evidenceLevel >= 5 && clauses(c.evidenceNote ?? "").some((p) => /peta|leaping bunny|cruelty free international|vegan society/i.test(p));
    return [shown ? supported(claim, cleanNote(c.evidenceNote)) : unproven(claim, "The brand says this. We found no certificate.", true)];
  }
  return null;
}

/** The claims as the Test transparency row should read them. A claim that rests only on the brand saying it was tested is a level 4 ("the brand says the finished
    product was tested; no report is public"), whatever level the analysis gave it: the row said "a clinical study is available" beside "we found no report". */
export const MAX_LEVEL_STATED = 4;

/** Any other supported claim whose note leans on in-vivo testing, when nothing of that test is shown, carries the same flag. */
const RESULT_SHOWN = /\bresults?\b|\bdata\b|\btrial\b/i;
export function flagStatedTest(i: ClaimsCheckItem, review: ProductReview): ClaimsCheckItem {
  if (/^\W*in[- ]?vitro tested\W*$/i.test(i.claim) && i.decision === "Publicly supported" && !LAB.test(i.note)) return { ...i, flag: "Report needed" };
  if (i.settled || i.decision !== "Publicly supported" || RESULT_SHOWN.test(i.note) || !clauses(i.note).some((p) => IN_VIVO.test(p))) return i;
  return testOf(review, IN_VIVO).strength === "report" ? i : { ...i, flag: "Report needed" };
}

/** The same SPF or PA said twice is one line. */
export function dropRepeats(items: ClaimsCheckItem[]): ClaimsCheckItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    if (!/^(?:SPF \d+(?:\.\d+)?\+*|PA\++)$/i.test(i.claim)) return true;
    const key = i.claim.toUpperCase();
    return seen.has(key) ? false : (seen.add(key), true);
  });
}
