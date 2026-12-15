/* Pictures for the Little Labels guide, all taken from the guide itself (public/images/little-labels).
   Only these few pages are public: the full guide stays in private storage. */
const DIR = "/images/little-labels";

export const PAGE_SIZE = { width: 760, height: 1352 };

export const PREVIEW_PAGES = [
  { src: `${DIR}/page-cover.webp`, caption: "The cover" },
  { src: `${DIR}/page-module-opener.webp`, caption: "Eight short modules" },
  { src: `${DIR}/page-shopping-checklist.webp`, caption: "What to buy, by age" },
  { src: `${DIR}/page-oils-at-a-glance.webp`, caption: "Which oils to keep or switch" },
  { src: `${DIR}/page-know-your-babys-skin.webp`, caption: "Know your baby’s skin" },
] as const;

export const STICKERS = {
  bath: `${DIR}/sticker-bath.webp`,
  duck: `${DIR}/sticker-duck.webp`,
  lotion: `${DIR}/sticker-lotion.webp`,
  tube: `${DIR}/sticker-tube.webp`,
  sponge: `${DIR}/sticker-sponge.webp`,
  socks: `${DIR}/sticker-socks.webp`,
  bottle: `${DIR}/sticker-bottle.webp`,
  bowl: `${DIR}/sticker-bowl.webp`,
  soap: `${DIR}/sticker-soap.webp`,
} as const;

/** The photo that opens each module, in module order. */
export const MODULE_PHOTOS = Array.from({ length: 8 }, (_, i) => `${DIR}/module-${i + 1}.webp`);
