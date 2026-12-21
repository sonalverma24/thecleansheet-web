import type { Metadata } from "next";
import Link from "next/link";
import { listPublicAnalyses, analysisName, type PublicAnalysis } from "@/lib/public-analysis-index";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "All Product Analyses",
  description: "Browse every indexable independent beauty and personal care product analysis by brand, including ingredient and marketing claim checks.",
  alternates: { canonical: absoluteUrl("/products/all") },
};

export default async function AllAnalysesPage() {
  const rows = await listPublicAnalyses();
  // Do not cache a temporary empty database read as a successful directory.
  if (!rows.length) throw new Error("Public analysis index unavailable");
  const groups = new Map<string, PublicAnalysis[]>();
  for (const row of rows) {
    const brand = row.brand.trim() || "Other brands";
    const group = groups.get(brand) ?? [];
    group.push(row);
    groups.set(brand, group);
  }
  return (
    <main className="mx-auto max-w-6xl px-5 py-12 text-[#282828]">
      <Link href="/products" className="text-sm font-medium text-[#248179] underline">Browse products</Link>
      <h1 className="mt-5 text-4xl font-display">All product analyses</h1>
      <p className="mt-3 text-base text-[#4a4a4a]">Browse our published analyses by brand. Each link opens the product&apos;s ingredient and claims assessment.</p>
      <div className="mt-9 columns-1 gap-10 sm:columns-2 lg:columns-3">
        {[...groups].map(([brand, products]) => (
          <section key={brand} className="mb-6 break-inside-avoid">
            <h2 className="mb-2 text-lg font-medium text-[#248179]">{brand}</h2>
            <ul className="space-y-2 text-sm">
              {products.map((p) => <li key={p.slug}><a className="hover:underline" href={"/analysis/" + encodeURIComponent(p.slug)}>{analysisName(p)}</a></li>)}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
