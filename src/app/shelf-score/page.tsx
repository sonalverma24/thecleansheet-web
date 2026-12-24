import type { Metadata } from "next";
import { getSiteStats } from "@/lib/site-stats";
import ShelfScorecard from "./ShelfScorecard";

export const revalidate = 43200; // 12 hours: saves and admin edits refresh pages straight away // the product and brand counts

const url = "https://thecleansheet.in/shelf-score";
const title = "Smart Shelf Score: How Well Do You Shop for Skincare?";
const description =
  "Are you buying the proof, or the promise? Answer 12 quick questions to see how well you shop for skincare, and the one habit to change first. Free, about 2 minutes.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "website" },
};

export default async function Page() {
  const { products, brands } = await getSiteStats();
  return <ShelfScorecard stats={{ products, brands }} />;
}
