import type { Metadata } from "next";
import {
  BrandPage, Certification, Community, Faq, Gates, Hero, HowItWorks,
  LegacyAnchorRedirect, Network, Pilot, Principles, Receive, ThreeWays,
} from "./brand-sections";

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
      <Certification />
      <Principles />
      <Gates />
      <Receive />
      <HowItWorks />
      <Pilot />
      <Community />
      <Network />
      <Faq />
    </BrandPage>
  );
}
