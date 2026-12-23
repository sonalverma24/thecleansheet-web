import type { Metadata } from "next";

// Metadata for /for-brands.
export const metadata: Metadata = {
  title: "Skincare Certification for Brands: Prove Your Claims",
  description:
    "Independent certification for beauty and personal care products. Your formula, tests, batch records and claims, checked against 20 gates. Founding pilot 2027 open for applications.",
  alternates: { canonical: "https://thecleansheet.in/for-brands" },
};

export default function ForBrandsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
