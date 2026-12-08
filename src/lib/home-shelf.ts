import type { ProductScorecard } from "@/data/brands/types";
import { resolveTier } from "@/components/scorecards/pillar-ui";
import { MARKER_OF_TIER } from "@/components/scorecards/pill-palette";
import { HOME_PICK_SLUGS, HOME_SHELF_MAX } from "@/data/home-picks";
import { getDisplayPrice, getProductCategoryLabel } from "@/lib/product-card-helpers";
import { productGroup } from "@/lib/registry-filters";

/* ────────────────────────────────────────────────────────────────
   HOME SHELF · the product cards on the home page.

   The cards are REAL stored reviews, shown with their real rating: one circle,
   green, yellow, red, or grey when we could not rate the product. No label.
   Nothing here can produce a "certified" status: certification is a
   separate, not-yet-live programme, so the shelf never reads
   `certificationStatus` and never invents a verdict.

   The shelf shows up to HOME_SHELF_MAX products: the ones the owner chose
   (src/data/home-picks.ts) when any of them have a stored analysis, otherwise
   the newest analyses, so each new analysis appears on its own. The seeded
   list below no longer decides who is shown: it only supplies the clean pack
   shot for a product that has one and the hero's "Popular checks" labels.
──────────────────────────────────────────────────────────────── */

export type ShelfCategory = "Cleansers" | "Toners" | "Exfoliants" | "Serums" | "Moisturisers" | "Spot care";

export const CATEGORY_ORDER: readonly ShelfCategory[] = [
  "Cleansers", "Toners", "Exfoliants", "Serums", "Moisturisers", "Spot care",
];

/** Shown under "All" only: a top-up review whose type is not one of the filter groups. */

export interface ShelfSeed {
  key: string;
  /** Lowercase brand as it appears in the stored review. */
  brand: string;
  /** Every fragment must appear in the normalised "brand + name" text. */
  mustContain: string[];
  category: ShelfCategory;
  /** Clean pack shot kept in /public (watermark-free). */
  image: string;
  /** The query used to generate the review (see scripts/home-shelf-reviews.mts). */
  reviewQuery: string;
  /** Short label for the hero's "Popular checks" links, when this product earns one. */
  popular?: string;
}

export const SHELF_SEEDS: readonly ShelfSeed[] = [
  { key: "anua-heartleaf-oil", brand: "anua", mustContain: ["heartleaf", "oil"], category: "Cleansers", image: "/images/home/products/anua-heartleaf-oil.webp", reviewQuery: "Anua Heartleaf Pore Control Cleansing Oil", popular: "Cleansing oil" },
  { key: "skin1004-centella-toner", brand: "skin1004", mustContain: ["tea trica", "toner"], category: "Toners", image: "/images/home/products/skin1004-centella-toner.webp", reviewQuery: "SKIN1004 Madagascar Centella Tea-Trica Purifying Toner" },
  { key: "cosrx-bha-liquid", brand: "cosrx", mustContain: ["bha", "blackhead"], category: "Exfoliants", image: "/images/home/products/cosrx-bha-liquid.webp", reviewQuery: "COSRX BHA Blackhead Power Liquid", popular: "BHA liquid" },
  { key: "iunik-centella-gel-cream", brand: "iunik", mustContain: ["calming gel cream"], category: "Moisturisers", image: "/images/home/products/iunik-centella-gel-cream.webp", reviewQuery: "iUNIK Centella Calming Gel Cream" },
  { key: "skin1004-centella-ampoule", brand: "skin1004", mustContain: ["tea trica", "ampoule"], category: "Serums", image: "/images/home/products/skin1004-centella-ampoule.webp", reviewQuery: "SKIN1004 Madagascar Centella Tea-Trica Relief Ampoule" },
  { key: "anua-heartleaf-foam", brand: "anua", mustContain: ["heartleaf", "foam"], category: "Cleansers", image: "/images/home/products/anua-heartleaf-foam.webp", reviewQuery: "Anua Heartleaf Quercetinol Pore Deep Cleansing Foam" },
  { key: "cosrx-master-patch", brand: "cosrx", mustContain: ["master patch"], category: "Spot care", image: "/images/home/products/cosrx-master-patch.webp", reviewQuery: "COSRX Master Patch Original Fit", popular: "Pimple patches" },
];

export interface ShelfCard {
  /** Which seeded product this is, or null for a top-up review. */
  seedKey: string | null;
  slug: string;
  href: string;
  brand: string;
  name: string;
  category: string;
  image: string | null;
  /** The rating circle: green, yellow, red, or null for grey (not rated). No label. */
  marker: "green" | "yellow" | "red" | null;
  note: string;
  /** The ticks the /products card shows (stored reviews only), or null. */
  glance: NonNullable<ProductScorecard["glance"]> | null;
  /** The price as the /products card shows it ("₹599"), or null when unknown. */
  price: string | null;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function matchSeed(seed: ShelfSeed, tile: Pick<ProductScorecard, "brand" | "productName">): boolean {
  const brand = norm(tile.brand ?? "");
  if (!brand.includes(seed.brand)) return false;
  const text = norm(`${tile.brand} ${tile.productName}`);
  return seed.mustContain.every((frag) => text.includes(frag));
}

/** The clean pack shot kept for this product, when it is one of the seeded shelf products. */
export function seedImageFor(tile: Pick<ProductScorecard, "brand" | "productName">): string | null {
  return SHELF_SEEDS.find((seed) => matchSeed(seed, tile))?.image ?? null;
}

/** Filter group for a stored review's type, or null when it is not a skincare group on the shelf. */
export function categoryFor(tile: Pick<ProductScorecard, "category" | "productName">): ShelfCategory | null {
  const text = norm(`${tile.category ?? ""} ${tile.productName ?? ""}`);
  // Hair, bath and body products are reviewed too, but the shelf is skincare.
  if (/\b(hair|shampoo|conditioner|scalp|bath|bathing|body|soap|deodorant|perfume|fragrance)\b/.test(text)) return null;
  if (/\b(patch|patches|spot treatment|pimple)\b/.test(text)) return "Spot care";
  if (/\b(cleanser|cleansing|face wash|facewash|foam|micellar)\b/.test(text)) return "Cleansers";
  if (/\b(toner|essence|mist)\b/.test(text)) return "Toners";
  if (/\b(exfoliant|exfoliator|exfoliating|peel|aha|bha|salicylic)\b/.test(text)) return "Exfoliants";
  if (/\b(serum|ampoule)\b/.test(text)) return "Serums";
  if (/\b(moisturi[sz]er|cream|lotion|gel)\b/.test(text)) return "Moisturisers";
  return null;
}

/** One short line for the card, from the review's own takeaway (never invented). */
export function shelfNote(summary: string | undefined): string {
  const s = (summary ?? "").replace(/\s+/g, " ").trim();
  if (!s) return "Every claim graded against the evidence.";
  const MAX = 150;
  if (s.length <= MAX) return s;
  const cut = s.slice(0, MAX);
  const at = cut.lastIndexOf(" ");
  return `${cut.slice(0, at > 80 ? at : MAX).replace(/[,;:.\s]+$/, "")}…`;
}

function toCard(tile: ProductScorecard, seedKey: string | null, category: string, image: string | null): ShelfCard {
  const marker = markerOf(tile);
  // Same price text as the /products card: the rupee sign, not "Rs.".
  const price = getDisplayPrice(tile).replace(/Rs\.?\s*/gi, "₹");
  return {
    seedKey,
    slug: tile.slug,
    href: `/analysis/${tile.slug}`,
    brand: tile.brand,
    name: tile.productName,
    category,
    image,
    marker,
    note: shelfNote(tile.summary),
    glance: tile.pill && tile.glance?.length ? tile.glance : null,
    price: price === "Price unavailable" ? null : price,
  };
}

const seedKeyFor = (tile: Pick<ProductScorecard, "brand" | "productName">): string | null => SHELF_SEEDS.find((seed) => matchSeed(seed, tile))?.key ?? null;

/** The rating circle a tile shows: the circle of its stored page, or of its standing when it has none. Null is grey (not rated). */
const markerOf = (tile: ProductScorecard): ShelfCard["marker"] =>
  tile.pill ? tile.pill.marker : MARKER_OF_TIER[resolveTier({ reviewTier: tile.reviewTier, score: tile.score })];

/** Owner rule (2026-11-05): with no picks, the home page shows the newest 2 Green, then the newest 3 Yellow. Never a Grey or a Red one. */
export const HOME_SHELF_MIX = { green: 2, yellow: 3 } as const;

/** `tiles` are stored analyses, newest first (listRepositoryCatalogueProducts). The shelf is the owner's picks, in the order given, when any of them exist,
    otherwise the newest Green ones then the newest Yellow ones (HOME_SHELF_MIX), never Grey or Red; never more than `max` and never a product twice.
    A picked slug with no analysis is skipped. */
export function buildShelf(tiles: ProductScorecard[], opts: { picks?: readonly string[]; max?: number; mix?: { green: number; yellow: number } } = {}): ShelfCard[] {
  const max = opts.max ?? HOME_SHELF_MAX;
  const picks = opts.picks ?? HOME_PICK_SLUGS;
  const mix = opts.mix ?? HOME_SHELF_MIX;
  const bySlug = new Map(tiles.map((t) => [t.slug, t]));
  const picked = [...new Set(picks)].flatMap((slug) => { const t = bySlug.get(slug); return t ? [t] : []; });
  const unique = [...new Map(tiles.map((t) => [t.slug, t])).values()];
  const newest = (marker: "green" | "yellow", count: number) => unique.filter((t) => markerOf(t) === marker).slice(0, count);
  const chosen = (picked.length ? picked : [...newest("green", mix.green), ...newest("yellow", mix.yellow)]).slice(0, max);
  return chosen.map((tile) => toCard(tile, seedKeyFor(tile), shelfTag(tile), seedImageFor(tile) ?? (tile.image || null)));
}

/** Last-resort tag, so a home card is never shown without one. */
export const FALLBACK_TAG = "Beauty";

/**
 * The type tag on a home card. Every card gets one (owner rule 2026-12-03): the same group the /products card is filed
 * under (productGroup), else the product's own stored category, else FALLBACK_TAG. categoryFor only knows the six
 * skincare filter groups, so hair, lip, body and sun products used to come out untagged.
 */
export function shelfTag(tile: ProductScorecard): string {
  const group = productGroup(tile);
  if (group !== "Other") return group;
  const label = getProductCategoryLabel(tile).replace(/\s+/g, " ").trim();
  if (label && label !== "Category Pending" && label.toLowerCase() !== "other") return label.charAt(0).toUpperCase() + label.slice(1);
  return FALLBACK_TAG;
}

/** Filter chips: only groups that actually have a card, in display order. */
export function shelfCategories(cards: ShelfCard[]): string[] {
  const present = new Set(cards.map((c) => c.category));
  return CATEGORY_ORDER.filter((c) => present.has(c));
}

/** Hero "Popular checks": links to reviews that actually exist (never a fresh paid review run). */
export function popularChecks(cards: ShelfCard[]): { label: string; href: string }[] {
  return SHELF_SEEDS.flatMap((seed) => {
    const card = seed.popular ? cards.find((c) => c.seedKey === seed.key) : undefined;
    return card && seed.popular ? [{ label: seed.popular, href: card.href }] : [];
  });
}
