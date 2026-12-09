import type { Metadata } from "next";
import { BrandPage, Community } from "../brand-sections";

export const metadata: Metadata = {
  title: "Founder Community for Beauty Brands",
  description:
    "An invite-only group for beauty and personal care founders trading suppliers, testing budgets and lessons. Separate from certification.",
  alternates: { canonical: "https://thecleansheet.in/for-brands/community" },
};

export default function Page() {
  return (
    <BrandPage>
      <Community />
    </BrandPage>
  );
}
