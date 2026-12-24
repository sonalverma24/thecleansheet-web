/* Higher-rated products that do the same job, for the end of the revamped product page. The rating is the one on the product's own card and page. The compare
   type alone is too wide ("Cleansers" holds a face wash, a balm and a micellar water), so a product must also match on form, on aim and on who it is for.
   No match is a normal answer: the page says so. Pure. */

import type { ProductScorecard } from "@/data/brands/types";
import { compareTypeOf } from "@/lib/compare-group";
import type { MarkerName } from "../pill-palette";

/** A listing card (listRepositoryCatalogueProducts): `concern` holds the category as the analysis wrote it. */
export type Tile = Pick<ProductScorecard, "slug" | "productName" | "brand" | "image" | "productType" | "category" | "subCategory" | "concern" | "keyActives" | "pill">;
export interface Alternative { slug: string; name: string; brand: string; image: string; marker: MarkerName }

const RANK: Record<MarkerName, number> = { red: 0, yellow: 1, green: 2 };
const first = (rules: [string, RegExp][], text: string, otherwise: string): string => rules.find(([, re]) => re.test(text))?.[0] ?? otherwise;

/** What kind of thing it is, inside its compare type. The first rule that matches wins. */
const FORM: Record<string, [string, RegExp][]> = {
  Cleansers: [["micellar", /micellar water|micellar.*(cleansing )?water/], ["oil or balm", /cleansing (oil|balm)|makeup remover/], ["wash", /./]],
  Moisturisers: [["glow", /strobe|highlighter/], ["with spf", /\bspf\b/], ["spray", /\b(spray|mist)\b/], ["body", /\b(body|hand|foot|lotion)\b/], ["retinoid", /retin(ol|al)\b/],
    ["acne", /acne|acmist|oil control/], ["ageing", /wrinkle|ag(e)?ing|firming|filler/], ["brightening", /bright|glow|whiten/], ["light", /\b(gel|jelly|light|water|hydrator|oil[- ]free)\b/], ["rich cream", /cr[eè]me?\b/], ["face", /./]],
  Sunscreens: [["body", /\bbody\b/], ["tinted", /tint/], ["mineral", /mineral/], ["face", /./]],
  Shampoos: [["dry", /dry shampoo/], ["anti-dandruff", /dandruff/], ["wash", /./]],
  Conditioners: [["leave-in", /leave[- ]in/], ["rinse-off", /./]],
  "Lip care": [["with spf", /\bspf\b/], ["oil", /lip oil|\boil\b/], ["balm", /./]],
  "Lip colour": [["tint", /tint/], ["lipstick", /./]],
  "Face makeup": [["concealer", /concealer/], ["foundation", /foundation/], ["other", /./]],
  "Body lotions & creams": [["hand", /\bhand\b/], ["body", /./]],
  "Body washes": [["exfoliating", /exfoliat/], ["lotion", /lotion/], ["wash", /./]],
};

/** What it is for, where products of one form do different jobs. Read from the first active that tells us. */
const AIM: [string, RegExp][] = [
  ["acne", /salicylic|sulph?ur|azelaic|benzoyl|willow|salix/i],
  ["ageing", /retin(ol|al)|peptide|bakuchiol/i],
  ["brightening", /ascorb|vitamin c\b|niacinamide|arbutin|kojic|tranexamic|melasyl|glycolic|lactic/i],
  ["hydration", /hyaluron|snail|polyglutamic|panthenol|ceramide|glycerin|squalane/i],
];
/** The name says it more reliably than an ingredient does ("Spot Fade", "Acne & Oil Control"), so it is read first. */
const AIM_IN_NAME: [string, RegExp][] = [["acne", /acne/], ["brightening", /bright|pigment|spot|glow|\btan\b/], ["ageing", /wrinkle|fine lines|ageing|aging/]];
const HAS_AIM = new Set(["Serums", "Cleansers"]);
const FOR_CHILDREN = /\b(baby|babies|kids?|junior|children|infants?|pa?ediatrics?)\b/;

/** Two products with the same key do the same job. Null: we cannot tell, so nothing is offered. */
export function jobOf(t: Tile): string | null {
  const type = compareTypeOf(t);
  if (!type) return null;
  const text = `${t.concern ?? ""} ${t.productName}`.toLowerCase();
  const form = FORM[type] ? first(FORM[type], text, "other") : "any";
  let aim = "any";
  if (HAS_AIM.has(type) && form !== "micellar" && form !== "oil or balm") {
    const found = first(AIM_IN_NAME, text, "") || t.keyActives.map((a) => first(AIM, a.name, "")).find(Boolean);
    if (!found && type === "Serums") return null;
    // A face wash rinses off: only an acne wash is a different thing to buy.
    aim = type === "Cleansers" ? (found === "acne" ? "acne" : "everyday") : (found as string);
  }
  return [type, form, aim, FOR_CHILDREN.test(text) ? "children" : "adults"].join(" / ");
}

const words = (t: Tile): Set<string> => new Set(t.keyActives.map((a) => a.name.toLowerCase().trim()).filter((n) => !/uv filter/.test(n)));

export function alternativesFor(slug: string, marker: MarkerName | null, tiles: Tile[], max = 3): Alternative[] {
  const self = tiles.find((t) => t.slug === slug);
  const job = self && jobOf(self);
  if (!self || !job || !marker || marker === "green") return [];
  const mine = words(self);
  const seen = new Set([self.productName.toLowerCase()]);
  return tiles
    .flatMap((t) => {
      const m = t.pill?.marker;
      if (!m || !t.slug || t.slug === slug || RANK[m] <= RANK[marker] || jobOf(t) !== job) return [];
      return [{ slug: t.slug, name: t.productName, brand: t.brand ?? "", image: t.image ?? "", marker: m, shared: [...words(t)].filter((w) => mine.has(w)).length }];
    })
    .sort((a, b) => RANK[b.marker] - RANK[a.marker] || b.shared - a.shared || a.name.localeCompare(b.name))
    .filter((a) => !seen.has(a.name.toLowerCase()) && seen.add(a.name.toLowerCase()))
    .slice(0, max)
    .map(({ slug: s, name, brand, image, marker: mk }) => ({ slug: s, name, brand, image, marker: mk }));
}
