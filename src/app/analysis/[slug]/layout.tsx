import { notFound, permanentRedirect } from "next/navigation";
import { storedReviewExists } from "@/lib/product-review-engine";
import { collapseDoubledPrefix } from "@/lib/slug-repair";

/* Status gate for product analysis pages.

   The page segment has a loading.tsx, so its body streams: by the time page.tsx calls notFound() the response has already
   started with HTTP 200, and Google records the removed review as a "Soft 404" (352 URLs in Search Console, Nov 2026). A layout
   renders OUTSIDE its own segment's loading boundary, so checking here, before anything streams, returns a real 404 (or a
   308 to the current slug) while the loading skeleton still shows for pages that exist.

   Old slugs that repeated the brand ("simple-simple-kind-to-skin-...") are sent to the current slug when that one exists. */
export default async function AnalysisLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (await storedReviewExists(slug)) return children;
  const repaired = collapseDoubledPrefix(slug);
  if (repaired && (await storedReviewExists(repaired))) permanentRedirect(`/analysis/${repaired}`);
  notFound();
}
