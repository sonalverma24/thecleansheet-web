import Link from "next/link";
import type { ReactNode } from "react";
import BuyGuideButton from "@/components/guides/BuyGuideButton";
import GuidePrice from "@/components/guides/GuidePrice";
import LittleLabelsCover from "@/components/guides/LittleLabelsCover";
import PriceTag from "@/components/guides/PriceTag";
import SkinGuideDownloads from "@/components/guides/SkinGuideDownloads";
import SkinGuidesCover from "@/components/guides/SkinGuidesCover";
import { LITTLE_LABELS } from "@/lib/paid-guides";
import { razorpayKeyId } from "@/lib/razorpay";
import { SKIN_GUIDES_BUNDLE } from "@/lib/skin-guide-downloads";

/* The downloadable guides, as two matching cards: 1. Skincare by skin type (free with a sign-up),
   2. Little Labels (paid). Used on /learn and /education. */

function ShelfCard({ id, n, label, title, subtitle, art, price, children }: {
  id: string; n: string; label: string; title: string; subtitle: string; art: ReactNode; price: ReactNode; children: ReactNode;
}) {
  return (
    <article id={id} className="scroll-mt-28 flex flex-col rounded-3xl bg-white border border-[rgba(40,40,40,0.1)] overflow-hidden">
      <div className="h-[250px] flex items-center justify-center bg-[radial-gradient(circle_at_50%_55%,#E3F3F1_0%,#F5FAF9_75%)]">{art}</div>
      <div className="flex flex-col flex-1 p-6 sm:p-8">
        <p className="text-[11px] uppercase tracking-[0.1em] text-[#248179]"><span className="tabular-nums">{n}</span> · {label}</p>
        <h3 className="font-display font-light text-[28px] sm:text-[32px] leading-[1.1] mt-2 text-[#262525]">{title}</h3>
        <p className="mt-2 text-[15px] leading-[1.6] text-[#767373]">{subtitle}</p>
        <div className="mt-auto pt-6 flex flex-col gap-4">
          {price}
          {children}
        </div>
      </div>
    </article>
  );
}

export default function GuideShelf({ returnTo, className = "" }: { returnTo: string; className?: string }) {
  return (
    <div className={`grid md:grid-cols-2 gap-5 ${className}`}>
      <ShelfCard
        id={SKIN_GUIDES_BUNDLE.id}
        n="01"
        label="For your skin"
        title={SKIN_GUIDES_BUNDLE.title}
        subtitle={SKIN_GUIDES_BUNDLE.subtitle}
        art={<SkinGuidesCover />}
        price={<PriceTag worth={SKIN_GUIDES_BUNDLE.worth} price="Free" note="when you sign up" />}
      >
        <SkinGuideDownloads returnTo={returnTo} />
      </ShelfCard>
      <ShelfCard
        id={LITTLE_LABELS.slug}
        n="02"
        label="For your baby"
        title={LITTLE_LABELS.title}
        subtitle={LITTLE_LABELS.subtitle}
        art={<Link href={LITTLE_LABELS.href} aria-label="See inside Little Labels" className="py-4"><LittleLabelsCover size="card" /></Link>}
        price={<GuidePrice guide={LITTLE_LABELS} />}
      >
        <BuyGuideButton guide={LITTLE_LABELS} available={razorpayKeyId() !== null} />
        <Link href={LITTLE_LABELS.href} className="tap text-[14px] text-[#248179] hover:underline underline-offset-[3px]">
          See inside, or open your guide
        </Link>
      </ShelfCard>
    </div>
  );
}
