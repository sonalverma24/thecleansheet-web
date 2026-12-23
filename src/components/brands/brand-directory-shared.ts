import type { PortfolioStanding, StandingColor, StandingCounts } from "@/lib/brand-directory";

/* Shared by the /brands page (a server component) and its directory (a client component): plain values only, so both can read them. */

export interface BrandCardData {
  slug: string;
  name: string;
  description: string | null;
  founded: string | null;
  countryOfOrigin: string | null;
  counts: StandingCounts;
  ratedCount: number;
  standing: PortfolioStanding;
  /** Up to four pack shots of the brand's analysed products (collageImages). */
  images: string[];
}

export const COLOR: Record<StandingColor, string> = {
  green: "#2f8a52", yellow: "#d9a514", red: "#b83f37", unrated: "#6f6a66",
};

export const COLOR_ORDER: readonly StandingColor[] = ["green", "yellow", "red", "unrated"];

export type BrandSort = "products" | "name";

/** Products analysed for a brand, whether or not each has a rating yet. */
export const productCountOf = (b: Pick<BrandCardData, "counts">): number => b.counts.green + b.counts.yellow + b.counts.red + b.counts.unrated;

/** "products": most products analysed first, then most rated, then A to Z. "name": A to Z. Sorts a copy. */
export function sortBrands<T extends Pick<BrandCardData, "counts" | "ratedCount" | "name">>(brands: readonly T[], sort: BrandSort): T[] {
  return [...brands].sort((a, b) => sort === "name"
    ? a.name.localeCompare(b.name)
    : productCountOf(b) - productCountOf(a) || b.ratedCount - a.ratedCount || a.name.localeCompare(b.name));
}

/** The counts in words, leaving out the zeros: "5 green · 6 yellow", "1 yellow · 5 not rated". */
export const countsText = (c: StandingCounts): string =>
  COLOR_ORDER.filter((k) => c[k]).map((k) => `${c[k]} ${k === "unrated" ? "not rated" : k}`).join(" · ");

/** Lower case, no accents and no punctuation, so "loreal" finds L'Oréal Paris and "reequil" finds Re'equil. */
const fold = (text: string): string =>
  text.normalize("NFKD").replace(/[\u0300-\u036f'\u2018\u2019]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const squash = (text: string): string => fold(text).replace(/ /g, "");

/** The brands a search finds, closest first: the name starts with it, then a word of the name does, then the name contains it,
    then the brand's description or country does. An empty search finds every brand, in the order given. */
export function searchBrands<T extends Pick<BrandCardData, "name" | "description" | "countryOfOrigin" | "counts" | "ratedCount">>(brands: readonly T[], query: string): T[] {
  const q = fold(query);
  // Letters we cannot fold ("मामा") or punctuation alone: something was typed, so nothing matches rather than everything.
  if (!q) return query.trim() ? [] : [...brands];
  const tight = q.replace(/ /g, "");
  const rank = (b: T): number => {
    const name = fold(b.name);
    if (squash(b.name).startsWith(tight)) return 0;
    if (` ${name}`.includes(` ${q}`)) return 1;
    if (squash(b.name).includes(tight)) return 2;
    if (q.length > 2 && [b.description, b.countryOfOrigin].some((t) => t && ` ${fold(t)}`.includes(` ${q}`))) return 3;
    return -1;
  };
  const found = brands.map((brand) => ({ brand, at: rank(brand) })).filter((r) => r.at >= 0);
  return [0, 1, 2, 3].flatMap((at) => sortBrands(found.filter((r) => r.at === at).map((r) => r.brand), "products"));
}

/** The heading a brand is filed under in the A to Z: its first letter, or "0-9". */
export function indexLetter(name: string): string {
  const first = squash(name).charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "0-9";
}
