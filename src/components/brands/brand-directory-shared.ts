import type { PortfolioStanding, StandingColor, StandingCounts } from "@/lib/brand-directory";

/* Shared by the /brands page (a server component) and its directory (a client component): plain values only, so both can read them. */

export interface BrandCardData {
  slug: string;
  name: string;
  description: string | null;
  founded: string | null;
  logoUrl: string | null;
  countryOfOrigin: string | null;
  indiaPresence: string | null;
  globalPresence: string | null;
  counts: StandingCounts;
  ratedCount: number;
  standing: PortfolioStanding;
  leadingColor: StandingColor | null;
}

/* The directory is three lists, by how much we know: brands with a portfolio standing (3+ rated products) as a table,
   brands with limited coverage (1 to 2 rated) as a compact grid, and brands with nothing rated yet as plain links. */

export const COLOR: Record<StandingColor, string> = {
  green: "#2f8a52", yellow: "#d9a514", red: "#b83f37", unrated: "#6f6a66",
};

export type BrandSort = "products" | "name" | "green";

/** Products analysed for a brand, whether or not each has a rating yet. */
export const productCountOf = (b: Pick<BrandCardData, "counts">): number => b.counts.green + b.counts.yellow + b.counts.red + b.counts.unrated;

/** The share of a brand's rated products that are green; 0 when none is rated. */
const greenShare = (b: Pick<BrandCardData, "counts" | "ratedCount">): number => (b.ratedCount ? b.counts.green / b.ratedCount : 0);

/** "products": most products analysed first, then most rated, then A to Z. "name": A to Z. "green": highest share of green rated products, then most products. Sorts a copy. */
export function sortBrands<T extends Pick<BrandCardData, "counts" | "ratedCount" | "name">>(brands: readonly T[], sort: BrandSort): T[] {
  const byProducts = (a: T, b: T) => productCountOf(b) - productCountOf(a) || b.ratedCount - a.ratedCount || a.name.localeCompare(b.name);
  return [...brands].sort((a, b) => {
    if (sort === "name") return a.name.localeCompare(b.name);
    if (sort === "green") return greenShare(b) - greenShare(a) || byProducts(a, b);
    return byProducts(a, b);
  });
}
