/* What a product thumbnail shows when we have no photo: the brand's name on cream, in the display face. One treatment everywhere a
   product tile appears. Hidden from screen readers, because the brand and product are always written beside it.
   card: product cards. small: the compare page. mark: the tiny compare tray, where only the first letter fits. */

const NAME = { card: "text-[20px] md:text-[22px]", small: "", mark: "text-[20px]" } as const;

export function NoPhoto({ brand, name, size = "card" }: { brand: string; name: string; size?: keyof typeof NAME }) {
  const words = brand.trim() || name.trim();
  // On the compare page the box is 72px: shrink a long word ("Neothera") until it fits on one line, instead of breaking it.
  const longest = Math.max(...words.split(/[\s-]+/).map((w) => w.length));
  const fit = size === "small" ? { fontSize: Math.min(14, Math.max(9, Math.floor(110 / longest))) } : undefined;
  return (
    <span aria-hidden className={`absolute inset-0 flex flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[inherit] bg-[#fbf8f4] text-center ${size === "card" ? "px-4 md:px-5" : "px-1"}`}>
      <span style={fit} className={`max-w-full font-display font-light leading-[1.15] text-[#282828] ${NAME[size]} ${size === "mark" ? "" : "line-clamp-3 break-words"}`}>
        {size === "mark" ? [...words][0]?.toUpperCase() : words}
      </span>
      {size === "card" && <span className="text-[11px] text-[#4a4a4a]">No photo yet</span>}
    </span>
  );
}
