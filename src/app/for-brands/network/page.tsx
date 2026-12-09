import type { Metadata } from "next";
import { BrandPage, Network } from "../brand-sections";

export const metadata: Metadata = {
  title: "Founder Network: Vendors Founders Recommend",
  description:
    "A directory of vendors built from founder recommendations, starting with packaging. Recommend a vendor.",
  alternates: { canonical: "https://thecleansheet.in/for-brands/network" },
};

export default function Page() {
  return (
    <BrandPage>
      <Network />
    </BrandPage>
  );
}
