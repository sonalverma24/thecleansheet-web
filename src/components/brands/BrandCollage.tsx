import Image from "next/image";
import type { ProductScorecard } from "@/data/brands/types";
import { seedImageFor } from "@/lib/home-shelf";
import { isTileRoute, tileImage } from "@/lib/tile-image";
import BrandLogo from "./BrandLogo";

/* The picture at the top of a brand's card on /brands: the pack shots of up to four of its analysed products, drawn through the same cleaned-up tile
   route as the product cards (so every shot sits on white at one size). One photo fills the frame; two sit side by side; three are one large and two
   small; four are a 2 x 2 grid. A brand with no product photo shows its logo (or initials) instead, so every card keeps the same height. */

export const COLLAGE_MAX = 4;

/** Up to four distinct pictures for a brand's collage, in the order its products are listed. */
export function collageImages(products: readonly Pick<ProductScorecard, "slug" | "brand" | "productName" | "image">[]): string[] {
  const out: string[] = [];
  for (const p of products) {
    const src = tileImage(p.slug, seedImageFor(p) ?? p.image ?? null);
    if (src && !out.includes(src)) out.push(src);
    if (out.length === COLLAGE_MAX) break;
  }
  return out;
}

const LAYOUT: Record<number, { grid: string; cells: string[] }> = {
  1: { grid: "grid-cols-1", cells: [""] },
  2: { grid: "grid-cols-2", cells: ["", ""] },
  3: { grid: "grid-cols-2 grid-rows-2", cells: ["row-span-2", "", ""] },
  4: { grid: "grid-cols-2 grid-rows-2", cells: ["", "", "", ""] },
};

export default function BrandCollage({ images, name, logoUrl }: { images: string[]; name: string; logoUrl: string | null }) {
  const shown = images.slice(0, COLLAGE_MAX);
  if (!shown.length) {
    return (
      <div className="aspect-[16/10] rounded-xl border border-[#eee9e4] bg-[#f7faf9] flex items-center justify-center">
        <BrandLogo name={name} logoUrl={logoUrl} size={72} />
      </div>
    );
  }
  const layout = LAYOUT[shown.length];
  return (
    <div aria-hidden className={`aspect-[16/10] grid ${layout.grid} gap-px overflow-hidden rounded-xl border border-[#eee9e4] bg-[#eee9e4]`}>
      {shown.map((src, i) => (
        <div key={src} className={`relative bg-white ${layout.cells[i]}`}>
          <Image src={src} alt="" fill sizes="(min-width: 1024px) 190px, (min-width: 640px) 25vw, 50vw" unoptimized={isTileRoute(src)} className="object-contain p-2" />
        </div>
      ))}
    </div>
  );
}
