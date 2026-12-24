import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BookOpen, Download } from "lucide-react";
import BuyGuideButton from "@/components/guides/BuyGuideButton";
import GuidePrice from "@/components/guides/GuidePrice";
import LittleLabelsCover from "@/components/guides/LittleLabelsCover";
import PagePeek from "@/components/guides/PagePeek";
import PurchasePixel from "@/components/guides/PurchasePixel";
import { MODULE_PHOTOS } from "@/lib/little-labels-art";
import { cookies } from "next/headers";
import GuideSignIn from "@/components/guides/GuideSignIn";
import { purchaseState } from "@/lib/guide-purchases";
import { guestOrderCookie } from "@/lib/paid-guide-request";
import { LITTLE_LABELS } from "@/lib/paid-guides";
import { razorpayKeyId } from "@/lib/razorpay";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Little Labels: how conscious parents buy baby care",
  description: "A paid handbook and workbook for parents of babies from birth to age three: how to judge any baby care product yourself.",
  alternates: { canonical: `https://thecleansheet.in${LITTLE_LABELS.href}` },
  // Share previews show the guide, not the site-wide card. Images: ./opengraph-image.tsx and ./twitter-image.tsx
  openGraph: {
    title: "Little Labels: every bottle says gentle. Here is how to know.",
    description: "A baby care guide for parents of babies from birth to age three. Judge any baby product yourself in about a minute.",
    url: `https://thecleansheet.in${LITTLE_LABELS.href}`,
    siteName: "The Clean Sheet",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Little Labels: every bottle says gentle. Here is how to know.",
    description: "A baby care guide for parents of babies from birth to age three.",
    site: "@thecleansheet",
  },
};

/* Each module's question and what a parent can do after it, taken from the module's own opening
   page; minutes and worksheets as printed there. */
const MODULES = [
  { q: "What does my baby really need?", takeaway: "Water, a mild cleanser, a barrier cream and a plain moisturiser cover most days. Know what can wait, and what to leave on the shelf.", mins: 4, sheets: 3 },
  { q: "What’s actually inside the bottle?", takeaway: "Read any ingredient list in three quick passes, and spot the five or six words that deserve your attention.", mins: 9, sheets: 3 },
  { q: "Can I trust what the brand is telling me?", takeaway: "Turn “dermatologist tested”, “clinically proven” or “100% natural” into one question that shows whether it means anything.", mins: 6, sheets: 2 },
  { q: "What should I look for in every product?", takeaway: "One set of questions for 20 product types, from wipes and oils to sunscreen and toothpaste.", mins: 7, sheets: 4 },
  { q: "Traditional wisdom meets modern science", takeaway: "Keep the maalish, change the oil: which family practices hold up, which to switch, and how to raise it kindly with elders.", mins: 7, sheets: 2 },
  { q: "Is this right for my baby?", takeaway: "Introduce new products safely, read a rash, and know when to call the doctor.", mins: 4, sheets: 4 },
  { q: "How do I know if a brand is trustworthy?", takeaway: "Check any label in 30 seconds for what Indian law requires, and know what to ask when the label runs out.", mins: 6, sheets: 5 },
  { q: "Build your baby’s personal care system", takeaway: "One product per job, a record of how your baby responds, and a 10-minute monthly check every caregiver can follow.", mins: 3, sheets: 5 },
];

async function access(): Promise<{ email: string | null; owned: boolean; paidAs: string | null; failed: boolean }> {
  const { data } = await (await createClient()).auth.getUser();
  const email = data.user ? (data.user.email ?? "your account") : null;
  const guestOrder = (await cookies()).get(guestOrderCookie(LITTLE_LABELS.slug))?.value;
  if (!data.user && !guestOrder) return { email, owned: false, paidAs: null, failed: false };
  try {
    return { email, ...(await purchaseState(data.user, LITTLE_LABELS, guestOrder)), failed: false };
  } catch (e) {
    console.error("[paid-guides] page", e);
    return { email, owned: false, paidAs: null, failed: true };
  }
}

const LINK_BUTTON = "tap underline underline-offset-2 text-[#248179] hover:text-[#1d6a63]";

export default async function LittleLabelsPage() {
  const { email, owned, paidAs, failed } = await access();
  return (
    <div className="bg-white min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <Link href="/learn#little-labels" className="hidden lg:inline-flex items-center gap-1.5 text-sm text-[#248179] hover:underline mb-8">
          <ArrowLeft size={14} /> Back to Learn
        </Link>
        {/* Text, then the cover, then the buy box on phones; cover beside both on wider screens. */}
        <div className="grid gap-y-8 md:gap-x-12 md:grid-cols-[minmax(0,1fr)_300px] md:[grid-template-areas:'top_art'_'buy_art']">
        <div className="md:[grid-area:top]">
        <p className="text-[11px] uppercase tracking-[0.14em] text-[#248179]">{owned ? "Your guide" : "Paid guide"}</p>
        <h1 className="font-display font-light text-[44px] sm:text-[64px] leading-[1.02] mt-3 text-[#262525]">{LITTLE_LABELS.title}</h1>
        <p className="mt-3 text-[18px] sm:text-[20px] leading-[1.5] text-[#767373]">{LITTLE_LABELS.subtitle}</p>
        <p className="mt-4 text-[14px] text-[#767373]">Handbook and workbook · Fillable PDF · Ages 0 to 3</p>
        </div>

        <div className="md:[grid-area:art] self-center py-6 rounded-[2rem] bg-[radial-gradient(circle_at_50%_45%,#E3F3F1_0%,#ffffff_70%)]">
          <LittleLabelsCover priority />
        </div>

        <div className="md:[grid-area:buy] self-start rounded-3xl bg-[#EDF8F7] p-6 sm:p-8">
          {(owned || paidAs !== null) && <PurchasePixel guide={LITTLE_LABELS} />}
          {owned ? (
            <>
              <div className="flex flex-wrap gap-3">
                <Link href={`${LITTLE_LABELS.href}/read`} className="inline-flex items-center gap-2 rounded-xl bg-[#248179] hover:bg-[#1d6a63] text-white text-[15px] px-6 py-3.5 transition-colors">
                  <BookOpen size={16} /> Read now
                </Link>
                <a href={`/api/paid-guides/${LITTLE_LABELS.slug}/file?download=1`} className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#248179]/30 hover:border-[#248179] text-[#248179] text-[15px] px-6 py-3.5 transition-colors">
                  <Download size={16} /> Download PDF
                </a>
              </div>
              <p className="mt-4 text-[14px] leading-[1.6] text-[#5f5c5c]">Bought by {email}. To fill in the worksheets, download the PDF. Please keep it for your own use.</p>
            </>
          ) : paidAs !== null ? (
            <>
              <p className="text-[20px] leading-[1.4] text-[#262525]">Payment received. Thank you!</p>
              <p className="mt-2 text-[15px] leading-[1.6] text-[#5f5c5c]">
                {email
                  ? `You paid as ${paidAs}, but you’re signed in as ${email}. Sign out from the menu, then sign in with ${paidAs} to read and download your guide.`
                  : `Sign in with ${paidAs}, the email you gave at checkout, to read and download your guide.`}
              </p>
              {!email && (
                <GuideSignIn guide={LITTLE_LABELS} email={paidAs} label="Sign in to open your guide" className="mt-4 rounded-xl bg-[#248179] hover:bg-[#1d6a63] text-white text-[15px] px-6 py-3.5 transition-colors" />
              )}
            </>
          ) : failed ? (
            <p className="text-[15px] leading-[1.6] text-[#262525]">We couldn’t check your purchase just now. If you have already paid, please don’t pay again. Refresh this page in a minute.</p>
          ) : (
            <>
              <GuidePrice guide={LITTLE_LABELS} className="mb-4" />
              <BuyGuideButton guide={LITTLE_LABELS} available={razorpayKeyId() !== null} />
              {email ? (
                <p className="mt-4 text-[14px] leading-[1.6] text-[#5f5c5c]">
                  The guide will open on this account, {email}. Bought it with another email? Sign in with that one to open it.
                </p>
              ) : (
                <p className="mt-4 text-[14px] leading-[1.6] text-[#5f5c5c]">
                  No account needed to pay. Afterwards, sign in with the email you gave at checkout to read and download it.
                  Already bought it? <GuideSignIn guide={LITTLE_LABELS} label="Sign in with that email" className={LINK_BUTTON} />.
                </p>
              )}
            </>
          )}
        </div>
        </div>

        <h2 className="font-display font-light text-[28px] mt-14 text-[#262525]">Take a peek inside</h2>
        <p className="mt-2 text-[16px] leading-[1.6] text-[#5f5c5c] max-w-2xl">Real pages from the guide. Tap one to see it up close.</p>
        <PagePeek />

        <h2 className="font-display font-light text-[28px] mt-12 text-[#262525]">What’s inside</h2>
        <p className="mt-2 text-[16px] leading-[1.6] text-[#5f5c5c] max-w-2xl">
          Eight short modules for parents in India, from pregnancy to age three. By the end, you can pick up any baby product and judge it yourself in about a minute.
        </p>
        <ol className="mt-6 border-t border-[rgba(40,40,40,0.1)]">
          {MODULES.map((m, i) => (
            <li key={m.q} className="grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[120px_minmax(0,1fr)] gap-4 sm:gap-6 py-5 border-b border-[rgba(40,40,40,0.1)]">
              <Image src={MODULE_PHOTOS[i]} alt="" width={360} height={270} sizes="120px" className="w-full h-auto rounded-xl object-cover" />
              <div>
                <p className="text-[13px] uppercase tracking-[0.06em] text-[#6f6c6c]"><span className="text-[#248179] tabular-nums">{String(i + 1).padStart(2, "0")}</span> · {m.q}</p>
                <p className="mt-1.5 text-[17px] sm:text-[18px] leading-[1.5] text-[#262525]">{m.takeaway}</p>
                <p className="mt-1.5 text-[13px] text-[#6f6c6c]">{m.mins} min read · {m.sheets} worksheets</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
