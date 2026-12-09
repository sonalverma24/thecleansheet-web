import type { Metadata } from "next";
import { BrandPage, Hero, LegacyAnchorRedirect, Pilot, ThreeWays } from "./brand-sections";

export const metadata: Metadata = {
  title: "For Brands: Certification, Founder Community and Network",
  description:
    "Independent certification for beauty and personal care products, an invite-only circle of founders, and a founder-recommended vendor network.",
  alternates: { canonical: "https://thecleansheet.in/for-brands" },
};

export default function Page() {
  return (
    <BrandPage>
      <LegacyAnchorRedirect />
      <Hero />
      <ThreeWays />
      <Pilot />
    </BrandPage>
  );
}
