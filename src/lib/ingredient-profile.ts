/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Ingredient profile text (the /ingredients/[slug] page)

   Turns one stored ingredient row into the sections and the FAQ the profile page shows.
   Rule (owner, 2026-12-03): no safety claim of our own. Every sentence here carries a value
   from a stored field (src/data/ingredients.json, or a discovered row of the `ingredients`
   table) or a signed-off alias; this file only adds the connecting words. When a field is
   empty, the sentence that would carry it is left out rather than filled with a default.

   Discovered rows were written by the automated model search with no source cited; their
   text is shown, but always under AUTOMATED_NOTE (owner decision 2026-12-03).
──────────────────────────────────────────────────────────────── */

import type { Ingredient } from "@/lib/ingredient-utils";
import type { IngredientProductRef, IngredientProductSummary } from "@/lib/ingredient-product-index";
import { INGREDIENT_ALIASES, isSignedOff } from "@/data/ingredient-aliases";

export type Fact = { label: string; text: string };
export type Faq = { q: string; a: string };
export type RuleRow = { market: string; status: string; limit: string };

export type IngredientProfile = {
  whatItIs: { lead: string[]; facts: Fact[] };
  safety: { lead: string[]; hazards: Fact[] };
  takeCare: Fact[];
  rules: { rows: RuleRow[]; notes: string[] };
  products: string | null;
  sources: { refs: string[]; notes: string; updated: string; confidence: string };
  automated: boolean;
  faqs: Faq[];
};

export const AUTOMATED_NOTE =
  "Written by our automated ingredient search; not yet checked against a primary source.";

const clean = (v?: string | null) => (v ?? "").trim();
/** Lower-case a stored phrase for use mid-sentence, keeping acronyms ("UV filter", "CMR", "PEG") as stored. */
const lower = (v: string) => v.split(/(\s+)/).map((w) => (/[A-Z]{2,}/.test(w) ? w : w.toLowerCase())).join("");
/** A "/" or ";" separated role list ("Humectant / Solvent") as a comma list. */
const roles = (fn: string) => lower(fn.replace(/\s*[/;]\s*/g, ", "));
/** End a stored value as a sentence without doubling its full stop. */
const sentence = (v: string) => (/[.!?]$/.test(v) ? v : `${v}.`);

/** Words in a stored value that mean something WAS found, even when the value starts with "None"/"No". */
const FOUND = /\b(yes|proposed|suspected|cat\.? ?\d|group [12]|repr\.|carc\.|reprotoxic|carcinogen)/i;

/** True when a stored flag records nothing found: empty, "No", "None", "None identified…", "Not classified…",
    "N/A", "Not applicable…", "0.00". A value that also names a finding ("None for leaf extract; seed extracts
    proposed CMR2") is not nothing. */
export function isNothingRecorded(v?: string | null): boolean {
  const s = clean(v);
  if (!s) return true;
  if (FOUND.test(s)) return false;
  return /^(no|none|n\/a|0\.00|not classified|not applicable)\b/i.test(s);
}

/** A stored value for display: a bare "No"/"None" becomes `none`; anything with more words is shown as stored. */
function shown(v: string | undefined, none: string): string {
  const s = clean(v);
  return /^(no|none|n\/a)$/i.test(s) ? none : s;
}

/** The stored concern level as a sentence. Quotes the level as stored ("Low-Medium", "Low (highly refined)"): it is
    never mapped to another level. */
export function concernSentence(ing: Ingredient): string {
  const level = clean(ing.Concern_Level_TCS);
  if (!level || /^n\/?a$/i.test(level)) return `We have not given ${ing.INCI_Name} a concern level.`;
  return `Our concern level for ${ing.INCI_Name} is ${level}.`;
}

/** Signed-off aliases (same substance, checked in PubChem or named in the row itself) that point at this row. */
export function aliasesOf(ing: Ingredient): string[] {
  return INGREDIENT_ALIASES.filter((a) => isSignedOff(a) && a.target === ing.INCI_Name).map((a) => a.alias);
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** One sentence on the analysed products that list this ingredient, from the stored analyses. */
export function productsSentence(name: string, s: IngredientProductSummary | null): string | null {
  if (!s || s.total === 0) return null;
  const parts = [
    s.green && `${s.green} rated Green`,
    s.yellow && `${s.yellow} Yellow`,
    s.red && `${s.red} Red`,
    s.grey && `${s.grey} not yet rated (Grey)`,
  ].filter(Boolean) as string[];
  const mix = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  const top =
    s.topFive > 0
      ? ` In ${s.topFive === s.total ? (s.total === 1 ? "that product" : "all of them") : `${s.topFive} of them`} it is one of the first five ingredients listed.`
      : "";
  return `We found ${name} in the ingredient lists of ${plural(s.total, "product")} we have analysed: ${mix}.${top}`;
}

const CANCER_WORDS = /carcin|cancer|dioxane|nitrosamine|formaldehyde|benzene|iarc|cmr/i;

export function buildIngredientProfile(
  ing: Ingredient,
  opts: { summary?: IngredientProductSummary | null; products?: IngredientProductRef[] } = {},
): IngredientProfile {
  const name = ing.INCI_Name;
  const automated = ing.Profile_Origin === "automated";
  const chem = clean(ing.Chemical_Name);
  const fn = clean(ing.Function);
  const origin = clean(ing.Ingredient_Origin);
  const common = clean(ing.Common_Products);
  const notes = clean(ing.Key_Safety_Notes);
  const aliases = aliasesOf(ing);

  /* ── What it is ── */
  const lead: string[] = [];
  if (automated) {
    if (clean(ing.Description)) lead.push(sentence(clean(ing.Description)));
    if (clean(ing.Why_Used)) lead.push(sentence(clean(ing.Why_Used)));
  } else {
    if (chem && chem.toLowerCase() !== name.toLowerCase()) lead.push(`${name} is the ingredient-label (INCI) name for ${chem}.`);
    if (fn) lead.push(`Its role in a formula: ${roles(fn)}.`);
    if (common && !/^all cosmetics$/i.test(common)) lead.push(`It is usually found in: ${lower(common)}.`);
    else if (common) lead.push("It is used across all kinds of cosmetics.");
  }
  const facts: Fact[] = [
    chem && { label: "Chemical name", text: chem },
    aliases.length > 0 && { label: "Also labelled as", text: aliases.join(", ") },
    fn && { label: "Function", text: fn },
    !automated && clean(ing.Category_Name) && { label: "Category", text: clean(ing.Category_Name) },
    origin && { label: "Origin", text: origin },
    clean(ing.CAS_Number) && { label: "CAS number", text: clean(ing.CAS_Number) },
    clean(ing.EC_Number) && { label: "EC number", text: clean(ing.EC_Number) },
    /^\d(\.\d+)?$/.test(clean(ing.Natural_ISO16128)) && { label: "Natural origin index (ISO 16128)", text: clean(ing.Natural_ISO16128) },
  ].filter(Boolean) as Fact[];

  /* ── Is it safe? ── */
  const safetyLead = [concernSentence(ing)];
  if (notes) safetyLead.push(`Our safety notes: ${sentence(notes)}`);
  const hazardFields: [string, string | undefined][] = [
    ["Cancer, genetic or reproductive harm (CMR)", ing.CMR_Flag],
    ["Cancer classification (IARC)", ing.IARC_Group],
    ["Hormone (endocrine) disruption", ing.Endocrine_Flag],
    ["EU substance of very high concern (SVHC)", ing.SVHC_Flag],
    ["Allergen", ing.Allergen_Flag],
  ];
  const hazards = hazardFields
    .filter(([, v]) => clean(v))
    .map(([label, v]) => ({ label, text: shown(v, "None recorded") }));

  /* ── Who should take care ── */
  const takeCare: Fact[] = [];
  const preg = clean(ing.Pregnancy_Restriction);
  if (preg) takeCare.push({ label: "Pregnancy", text: shown(preg, "No pregnancy restriction recorded") });
  const baby = clean(ing.Baby_Restriction);
  if (baby) takeCare.push({ label: "Babies and children", text: shown(baby, "No restriction for babies recorded") });
  if (!isNothingRecorded(ing.Allergen_Flag)) takeCare.push({ label: "Allergies", text: clean(ing.Allergen_Flag) });
  const format = clean(ing.Format_Restriction);
  if (format && !/^(both|none)$/i.test(format)) takeCare.push({ label: "How it may be used", text: format });
  const ifra = clean(ing.IFRA_Restriction);
  if (ifra && !isNothingRecorded(ifra)) takeCare.push({ label: "Fragrance limits (IFRA)", text: ifra });
  const vegan = clean(ing.Vegan);
  if (vegan && !/^yes$/i.test(vegan)) takeCare.push({ label: "Vegans", text: /^no$/i.test(vegan) ? "Not vegan" : vegan });

  /* ── Rules by market ── */
  const rows: RuleRow[] = (
    [
      ["India (CDSCO)", ing.India_Status, ing.Max_Concentration_India],
      ["EU", ing.EU_Status, ing.Max_Concentration_EU],
      ["US (FDA)", ing.US_FDA_Status, ing.Max_Concentration_US],
      ["Korea (MFDS)", ing.Korea_Status, ing.Max_Concentration_Korea],
      ["Australia (TGA)", ing.Australia_TGA_Status, ""],
      ["Canada (Health Canada)", ing.Canada_NHPID_Status, ""],
    ] as [string, string | undefined, string | undefined][]
  )
    .filter(([, status, limit]) => clean(status) || clean(limit))
    .map(([market, status, limit]) => ({ market, status: clean(status) || "Not specified", limit: clean(limit) }));
  const ruleNotes: string[] = [];
  if (clean(ing.EU_Annex)) ruleNotes.push(`EU annex: ${clean(ing.EU_Annex)}.`);
  if (automated && clean(ing.Regulatory_Note)) ruleNotes.push(sentence(clean(ing.Regulatory_Note)));

  /* ── Sources ── */
  const refs = automated ? [] : clean(ing.Source_Reference).split(/\s*;\s*/).filter(Boolean);
  const sources = {
    refs,
    notes: automated ? "" : clean(ing.Verification_Notes),
    updated: clean(ing.Last_Updated),
    confidence: clean(ing.Data_Confidence),
  };

  /* ── FAQ (also the FAQPage JSON-LD) ── */
  const tag = automated ? ` (${AUTOMATED_NOTE})` : "";
  const faqs: Faq[] = [];
  const whyMatters = automated ? notes : "";
  faqs.push({
    q: `Is ${name} bad for skin?`,
    a: [concernSentence(ing), automated ? (whyMatters && sentence(whyMatters) + tag) : notes && `Our safety notes: ${sentence(notes)}`]
      .filter(Boolean).join(" "),
  });
  if (automated && clean(ing.Description)) {
    faqs.push({ q: `What is ${name}?`, a: sentence(clean(ing.Description)) + tag });
  }
  if (!automated && (origin || (chem && chem.toLowerCase() !== name.toLowerCase()))) {
    faqs.push({
      q: `What is ${name} made from?`,
      a: [
        chem && chem.toLowerCase() !== name.toLowerCase() && `${name} is the ingredient-label name for ${chem}.`,
        origin && `Our record lists its origin as: ${lower(origin)}.`,
      ].filter(Boolean).join(" "),
    });
  }
  if (fn) {
    faqs.push({
      q: `What does ${name} do in skincare?`,
      a: automated && clean(ing.Why_Used)
        ? sentence(clean(ing.Why_Used)) + tag
        : [`Its role in a formula: ${roles(fn)}.`, common && `It is usually found in: ${lower(common)}.`].filter(Boolean).join(" "),
    });
  }
  if (clean(ing.IARC_Group) || clean(ing.CMR_Flag)) {
    faqs.push({
      q: `Does ${name} cause cancer?`,
      a: [
        clean(ing.IARC_Group) && `IARC (the WHO cancer agency) classification in our record: ${sentence(shown(ing.IARC_Group, "none recorded"))}`,
        clean(ing.CMR_Flag) && `CMR classification (carcinogenic, mutagenic or toxic to reproduction): ${sentence(shown(ing.CMR_Flag, "none recorded"))}`,
        notes && CANCER_WORDS.test(notes) && `Our safety notes: ${sentence(notes)}`,
      ].filter(Boolean).join(" "),
    });
  }
  if (preg) faqs.push({ q: `Is ${name} safe during pregnancy?`, a: `Our record for pregnancy: ${sentence(shown(preg, "no restriction recorded"))}` });
  if (baby) faqs.push({ q: `Is ${name} safe for babies?`, a: `Our record for babies and children: ${sentence(shown(baby, "no restriction recorded"))}` });
  if (!isNothingRecorded(ing.Allergen_Flag)) {
    faqs.push({ q: `Can ${name} cause an allergic reaction?`, a: `Our record flags it as an allergen: ${sentence(clean(ing.Allergen_Flag))}` });
  }
  if (vegan) {
    faqs.push({
      q: `Is ${name} vegan?`,
      a: /^yes$/i.test(vegan) ? `Yes, our record lists ${name} as vegan.` : /^no$/i.test(vegan) ? `No, our record lists ${name} as not vegan${origin ? ` (origin: ${lower(origin)})` : ""}.` : `Our record: ${sentence(vegan)}`,
    });
  }
  const india = clean(ing.India_Status);
  const eu = clean(ing.EU_Status);
  if (india || eu) {
    const limIndia = clean(ing.Max_Concentration_India);
    faqs.push({
      q: `Is ${name} allowed in India?`,
      a: [
        india && `India: ${sentence(india)}`,
        limIndia && `Maximum concentration in India: ${sentence(limIndia)}`,
        eu && `EU: ${sentence(eu)}`,
      ].filter(Boolean).join(" "),
    });
  }
  const products = productsSentence(name, opts.summary ?? null);
  if (products) {
    const named = (opts.products ?? []).slice(0, 3).map((p) => `${p.productName} (${p.brandName})`);
    faqs.push({
      q: `Which products contain ${name}?`,
      a: `${products}${named.length ? ` They include ${named.join("; ")}.` : ""}`,
    });
  }

  return {
    whatItIs: { lead, facts },
    safety: { lead: safetyLead, hazards },
    takeCare,
    rules: { rows, notes: ruleNotes },
    products,
    sources,
    automated,
    faqs: faqs.filter((f) => f.a.trim()),
  };
}
