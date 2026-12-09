import type { Metadata } from "next";
import { BrandPage, Certification, Faq, Gates, HowItWorks, Pilot, Principles, Receive } from "../brand-sections";

export const metadata: Metadata = {
  title: "TCCS Certification for Brands",
  description:
    "Independent assessment of your product's formula, testing, manufacturing and claims against twenty gates, with a public proof record. Join the founding pilot.",
  alternates: { canonical: "https://thecleansheet.in/for-brands/certification" },
};

export default function Page() {
  return (
    <BrandPage>
      <Certification />
      <Principles />
      <Gates />
      <Receive />
      <HowItWorks />
      <Pilot />
      <Faq />
    </BrandPage>
  );
}
