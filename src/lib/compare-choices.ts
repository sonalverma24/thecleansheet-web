import type { ProductScorecard } from "@/data/brands/types";
import { MARKER_OF_TIER } from "@/components/scorecards/pill-palette";
import { resolveTier } from "@/components/scorecards/pillar-ui";
import { compareTypeOf } from "@/lib/compare-group";
import { seedImageFor } from "@/lib/home-shelf";

/* What the starting page of /compare offers: the analysed products, grouped by the type they are compared within (compare-group.ts).
   A type with one product has nothing to be compared with, and an unfiled product has no type, so neither is offered. */

export interface Choice { slug: string; brand: string; name: string; image: string | null; marker: "green" | "yellow" | "red" | null }
export interface ChoiceGroup { type: string; items: Choice[] }

/** The most products first, so the first type shown is the most useful one. Inside a type, rated products come before the ones we could not rate
    (two of those end in "No pick yet"), each in the order given (newest first). */
export function compareChoices(tiles: ProductScorecard[]): ChoiceGroup[] {
  const groups = new Map<string, Map<string, Choice>>();
  for (const t of tiles) {
    const type = compareTypeOf(t);
    if (!type) continue;
    if (!groups.has(type)) groups.set(type, new Map());
    const group = groups.get(type)!;
    if (group.has(t.slug)) continue;
    group.set(t.slug, {
      slug: t.slug, brand: t.brand, name: t.productName, image: seedImageFor(t) ?? (t.image || null),
      marker: t.pill ? t.pill.marker : MARKER_OF_TIER[resolveTier({ reviewTier: t.reviewTier, score: t.score })],
    });
  }
  return [...groups].map(([type, m]) => ({ type, items: [...m.values()].sort((a, b) => Number(!a.marker) - Number(!b.marker)) })).filter((g) => g.items.length > 1)
    .sort((a, b) => b.items.length - a.items.length || a.type.localeCompare(b.type));
}
