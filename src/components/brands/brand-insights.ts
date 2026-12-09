import { productCountOf, type BrandCardData } from "./brand-directory-shared";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface Insight { href: string; label: string; name: string; detail: string; tone: "green" | "red" | "neutral" }

export const INSIGHT_TONE: Record<Insight["tone"], { bg: string; border: string; label: string }> = {
  green: { bg: "#f2f9f4", border: "#cde6d5", label: "#256b3e" },
  red: { bg: "#fcf1ef", border: "#f0cfcb", label: "#a3302a" },
  neutral: { bg: "#f9f8f7", border: "#e5dfd6", label: "#55504d" },
};

/** Up to three facts about the directory, worked out from the brands themselves: a card is left out when nothing supports it. */
export function brandInsights(brands: readonly BrandCardData[]): Insight[] {
  const out: Insight[] = [];
  const byMost = (color: "green" | "red") => [...brands].filter((b) => b.standing === color)
    .sort((a, b) => b.counts[color] - a.counts[color] || productCountOf(b) - productCountOf(a) || a.name.localeCompare(b.name));
  for (const [color, word] of [["green", "Green"], ["red", "Red"]] as const) {
    const list = byMost(color);
    if (!list.length) continue;
    const top = list[0];
    out.push({
      href: "/brands/" + top.slug, tone: color, name: top.name,
      label: list.length === 1 ? `Only Mostly ${word} brand` : `Mostly ${word} · 1 of ${list.length} brands`,
      detail: `${top.counts[color]} of ${top.ratedCount} rated products ${color}`,
    });
  }
  const most = [...brands].sort((a, b) => productCountOf(b) - productCountOf(a) || b.ratedCount - a.ratedCount || a.name.localeCompare(b.name))[0];
  if (most && productCountOf(most) > 1) {
    const parts = (["green", "yellow", "red"] as const).filter((c) => most.counts[c]).map((c) => `${most.counts[c]} ${c}`);
    out.push({
      href: "/brands/" + most.slug, tone: "neutral", name: most.name, label: "Most analysed",
      detail: [plural(productCountOf(most), "product", "products"), ...parts].join(", "),
    });
  }
  return out;
}
