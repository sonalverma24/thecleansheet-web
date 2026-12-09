import type { Metadata } from "next";

// Metadata for /for-brands.
export const metadata: Metadata = {
  title: "For Brands: Certification, Founder Community and Directory",
  description:
    "Independent certification for beauty and personal care products against twenty gates (formula, testing, manufacturing, label and claims), an invite-only circle of founders, and a vetted vendor directory.",
  alternates: { canonical: "https://thecleansheet.in/for-brands" },
};

export default function ForBrandsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
