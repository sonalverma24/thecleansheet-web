import PriceTag from "@/components/guides/PriceTag";
import { priceLabel, valueLabel, type PaidGuide } from "@/lib/paid-guides";

export default function GuidePrice({ guide, className = "" }: { guide: PaidGuide; className?: string }) {
  return <PriceTag worth={valueLabel(guide)} price={priceLabel(guide)} className={className} />;
}
