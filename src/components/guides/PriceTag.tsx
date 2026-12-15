/* "Worth ₹2,999 ₹199": the crossed-out figure is the guide's stated value, not a past price. */
export default function PriceTag({ worth, price, note, className = "" }: { worth: string; price: string; note?: string; className?: string }) {
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2.5 gap-y-1 ${className}`}>
      <span className="text-[14px] text-[#8E8B8B]">
        Worth <s className="decoration-[#C0392B]/70">{worth}</s>
      </span>
      <span className="font-display text-[32px] leading-none text-[#262525]">{price}</span>
      {note && <span className="text-[14px] text-[#248179]">{note}</span>}
    </p>
  );
}
