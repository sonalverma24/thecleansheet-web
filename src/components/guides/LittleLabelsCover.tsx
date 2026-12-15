import CoverStack, { type StackSticker } from "@/components/guides/CoverStack";
import { PAGE_SIZE, PREVIEW_PAGES, STICKERS } from "@/lib/little-labels-art";

/* The Little Labels cover with its own stickers. "hero" for the guide page, "card" for the guide cards. */
const STICKER_LAYOUT: Record<"hero" | "card", StackSticker[]> = {
  hero: [
    { src: STICKERS.duck, w: 80, tilt: 10, pos: { top: "-6%", right: "-24%" }, delay: 0 },
    { src: STICKERS.socks, w: 66, tilt: -14, pos: { top: "4%", left: "-26%" }, delay: 0.8 },
    { src: STICKERS.lotion, w: 50, tilt: -8, pos: { top: "54%", left: "-26%" }, delay: 1.6 },
    { src: STICKERS.soap, w: 74, tilt: 6, pos: { bottom: "-4%", right: "-26%" }, delay: 0.4 },
  ],
  card: [
    { src: STICKERS.duck, w: 54, tilt: 10, pos: { top: "-6%", right: "-30%" }, delay: 0 },
    { src: STICKERS.socks, w: 44, tilt: -14, pos: { bottom: "6%", left: "-30%" }, delay: 0.8 },
  ],
};

const page = (src: string) => ({ src, ...PAGE_SIZE });

export default function LittleLabelsCover({ size = "hero", priority = false }: { size?: "hero" | "card"; priority?: boolean }) {
  return (
    <CoverStack
      back={[page(PREVIEW_PAGES[2].src), page(PREVIEW_PAGES[3].src)]}
      front={page(PREVIEW_PAGES[0].src)}
      alt="Cover of Little Labels: every bottle says gentle, here is how to know"
      stickers={STICKER_LAYOUT[size]}
      width={size === "hero" ? "w-[200px] sm:w-[240px]" : "w-[118px]"}
      sizes={size === "hero" ? "240px" : "118px"}
      priority={priority}
    />
  );
}
