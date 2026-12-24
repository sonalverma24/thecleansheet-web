import type { Metadata } from "next";
import { SHARE_IMAGES } from "@/lib/seo";
import ReadinessScorecard from "./ReadinessScorecard";

const url = "https://thecleansheet.in/for-brands/readiness";
const title = "Claim Readiness Score for Beauty Brands";
const description =
  "Could you back every claim on your pack? Answer 15 questions about one product to see which evidence you have, what is missing, and what to fix first. Free, about 4 minutes.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", images: SHARE_IMAGES },
};

export default function Page() {
  return <ReadinessScorecard />;
}
