"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Minus, Plus, TriangleAlert, X } from "lucide-react";
import type { ProductScorecard } from "@/data/brands/types";
import { resolveTier } from "@/components/scorecards/pillar-ui";
import { MARKER_OF_TIER } from "@/components/scorecards/pill-palette";
import { RatingDot } from "@/components/scorecards/RatingDot";
import { getDisplayPrice } from "@/lib/product-card-helpers";
import { seedImageFor, shelfNote } from "@/lib/home-shelf";
import { isTileRoute, tileImage } from "@/lib/tile-image";
import { NoPhoto } from "@/components/registry/NoPhoto";
import { track } from "@/lib/analytics";

/* One product, on /products and on its brand's page: the pack shot on a quiet tile with its rating circle, then brand, name, one line of facts from the
   analysis, one line of ticks (what to watch for comes first) and the price. No box around it: the picture and the space do that.
   The whole card opens the analysis (the title link is stretched over it); the compare
   button sits above that link so it does not navigate. */

export function productId(p: Pick<ProductScorecard, "brandSlug" | "slug">): string {
  return `${p.brandSlug}/${p.slug}`;
}

export function productHref(p: ProductScorecard): string {
  return p.freshReview ? `/analysis/${p.slug}` : `/brands/${p.brandSlug}/${p.slug}`;
}

/* The ticks (pills page only). Each is a tick, a cross or a dash in a round badge (or the orange triangle of the product page, for an ingredient the
   product contains), then the words. On a listing card the row is one line and a tick that does not fit on it is not drawn at all, so the card keeps
   its size however many ticks the product has. The home shelf (`showAll`) draws them as small chips, on as many lines as they need. */
const GLANCE_TONE = {
  yes: { bg: "#f0f6f6", border: "#cae1df", dot: "#1d6761", Icon: Check, sr: " (yes)" },
  no: { bg: "#fcf1ef", border: "#f0cfcb", dot: "#b83f37", Icon: X, sr: " (no)" },
  caution: { bg: "#fdf4ea", border: "#f2d6b8", dot: "#E08A3C", Icon: TriangleAlert, sr: " (caution)" },
  unknown: { bg: "#f1ece3", border: "#e8e1d6", dot: "#6f6a66", Icon: Minus, sr: " (not known)" },
} as const;

/** On a card, "Flagged ingredients: Homosalate and Benzophenone-3" reads as "Flagged ingredients": the names would be cut off mid-word, and the page lists them. */
export const cardGlanceText = (label: string): string => label.replace(/^(Flagged ingredients?|Pregnancy (?:caution|ingredient flags?)): .+$/, "$1");

const isCaution = (g: Glance) => g.state === "no" && !!g.caution;
type Glance = NonNullable<ProductScorecard["glance"]>[number];

/** Only one or two ticks fit on a listing card, so what a shopper should watch for comes before the ticks. The order is otherwise the page's. */
export function watchFirst(items: Glance[]): Glance[] {
  const rank = (g: Glance) => (g.state === "no" ? 0 : g.state === "yes" ? 1 : 2);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** `showAll`: from tablet up, let the row grow so no tick is cut off (the narrow five-across home cards fit one per line, and would hide a "no"). */
export function GlanceRow({ items, showAll = false }: { items: Glance[]; showAll?: boolean }) {
  return (
    <ul aria-label="At a glance" className={`flex flex-wrap content-start overflow-hidden ${showAll ? "gap-1 h-[22px] md:h-auto" : "gap-x-3 h-[22px]"}`}>
      {items.map((g) => {
        // A cross beside "Contains fragrance" would read as "contains none": what the product contains is a caution, as on its page.
        const caution = isCaution(g);
        const t = GLANCE_TONE[caution ? "caution" : g.state];
        const text = g.text ?? g.label;
        return (
          <li
            key={g.label}
            title={text}
            className={`inline-flex items-center h-[22px] max-w-full leading-none text-[#282828] ${showAll ? "gap-1 rounded-full border pl-[3px] pr-2 text-[10.5px] md:text-[11px] font-medium" : "gap-1.5 text-[14px]"}`}
            style={showAll ? { background: t.bg, borderColor: t.border } : undefined}
          >
            <span aria-hidden className="flex-none inline-flex items-center justify-center w-3.5 h-3.5 rounded-full text-white" style={caution ? { color: t.dot } : { background: t.dot }}>
              <t.Icon size={caution ? (showAll ? 12 : 14) : 9} strokeWidth={caution ? 2.25 : 3.5} />
            </span>
            <span className={showAll ? "truncate" : "truncate leading-[22px]"}>{cardGlanceText(text)}</span>
            <span className="sr-only">{t.sr}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function MarketCard({
  product,
  comparing,
  compareBlock,
  onCompare,
  onOpen,
  eager = false,
}: {
  product: ProductScorecard;
  comparing: boolean;
  /** Why this product cannot join the comparison now (another type is being compared, the list is full, or its type is not filed), or null. */
  compareBlock: string | null;
  onCompare: (id: string) => void;
  /** Called first when the card's link is clicked. It may stop the navigation (the sign-in gate does), in which case the open is not counted. */
  onOpen?: (e: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
  /** The first row of a list: its pictures are on screen at once, so they are not left to load late. */
  eager?: boolean;
}) {
  // The rating is one circle: green, yellow, red, or grey (not rated). A card of a stored review (the pills page) shows the circle its page shows; a catalogue
  // product with no stored review shows the circle of its standing. No label either way.
  const marker = product.pill ? product.pill.marker : MARKER_OF_TIER[resolveTier({ reviewTier: product.reviewTier, score: product.score })];
  const glance = product.pill && product.glance?.length ? watchFirst(product.glance) : null;
  const image = tileImage(product.slug, seedImageFor(product) ?? product.image ?? null);
  // Some catalogue prices are free text ("Rs.150–340 (for 100ml)"): show the rupee sign, not "Rs.".
  const price = getDisplayPrice(product).replace(/Rs\.?\s*/gi, "₹");
  const hasPrice = price !== "Price unavailable";
  const id = productId(product);
  const blocked = !comparing && !!compareBlock;

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-square overflow-hidden rounded-[14px] bg-[#f5f2ed]">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1024px) 260px, (min-width: 768px) 30vw, 46vw"
            unoptimized={isTileRoute(image)}
            loading={eager ? "eager" : "lazy"}
            // Pack shots are cut on white: multiplied onto the tile, the white goes and the pack stays.
            className="object-contain p-[9%] mix-blend-multiply transition-transform duration-[360ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] motion-safe:md:group-hover:scale-[1.05]"
          />
        ) : (
          <NoPhoto brand={product.brand} name={product.productName} />
        )}
        <span className="absolute left-3 top-3 md:left-4 md:top-4 flex"><RatingDot marker={marker} size={18} /></span>
        {product.newArrival && (
          <span className="absolute right-2.5 top-2.5 md:right-3 md:top-3 rounded-full bg-[#d6ff3e] px-2.5 py-1 text-[14px] font-semibold leading-none text-[#282828]">New</span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 pt-3 md:pt-4">
        <span className="truncate text-[14px] leading-[1.3] text-[#5f5955]">{product.brand}</span>
        <h3 className="font-sans font-semibold text-[16px] md:text-[17px] leading-[1.3] text-[#282828] line-clamp-2">
          <Link
            href={productHref(product)}
            onClick={(e) => {
              onOpen?.(e, productHref(product));
              if (!e.defaultPrevented) track("scorecard_opened", { slug: product.slug });
            }}
            onAuxClick={(e) => {
              if (e.button === 1) onOpen?.(e, productHref(product));
            }}
            className="decoration-1 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-[14px] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[#248179]"
          >
            {product.productName}
          </Link>
        </h3>
        {/* The box hides it on phones and the paragraph clamps it: one element cannot do both, because each sets `display`. */}
        <div className="hidden md:block"><p className="text-[15px] text-[#4a4a4a] leading-[1.5] line-clamp-3">{shelfNote(product.summary)}</p></div>
        {glance && <GlanceRow items={glance} />}

        <div className="mt-auto flex items-center justify-between gap-1 pt-1">
          <span title={hasPrice ? price : undefined} className={`min-w-0 truncate text-[15px] tabular-nums ${hasPrice ? "text-[#282828]" : "text-[#6f6965]"}`}>{hasPrice ? price : "Price n/a"}</span>
          <button
            type="button"
            aria-pressed={comparing}
            // Not `disabled`: a refused click still has to reach the page, which says why in the tray.
            aria-disabled={blocked || undefined}
            title={blocked ? (compareBlock ?? undefined) : comparing ? "Remove from comparison" : "Add to comparison"}
            onClick={() => onCompare(id)}
            className={`relative z-10 -mr-3 flex-none inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-semibold whitespace-nowrap transition-[background-color,color,scale] duration-100 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-[#248179] ${
              comparing
                ? "bg-[#248179] text-white"
                : blocked
                  ? "text-[#8a837d] cursor-not-allowed"
                  : "text-[#1d6b64] hover:bg-[#e3f1ef]"
            }`}
          >
            {comparing ? <Check aria-hidden size={16} strokeWidth={2.5} /> : <Plus aria-hidden size={16} strokeWidth={2.5} />}
            <span className="hidden md:inline">{comparing ? "Added" : "Compare"}</span>
            <span className="sr-only md:hidden">{comparing ? "Remove from comparison" : "Add to comparison"}</span>
            {blocked && <span className="sr-only">. {compareBlock}</span>}
          </button>
        </div>
      </div>
    </article>
  );
}
