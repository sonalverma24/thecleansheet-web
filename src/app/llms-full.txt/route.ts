import { listPublicAnalyses, analysisName } from "@/lib/public-analysis-index";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Complete live content-feed index. One text document per analysis keeps
 * responses small, independently cacheable and directly citable as the
 * catalogue grows, rather than loading hundreds of reviews into one response.
 */
export async function GET() {
  const analyses = await listPublicAnalyses();
  // A failed/empty repository read must not be cached as a successful empty feed.
  if (!analyses.length) return new Response("Analysis index temporarily unavailable.", {
    status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });
  const lines = [
    "# The Clean Sheet: Full analysis content feed",
    "",
    "> Independent editorial analyses of cosmetic ingredients, claims and publicly available evidence. Missing public evidence is not proof that a claim is false. These are not certificates or clinical safety assurances.",
    "",
    "Each entry links to the canonical analysis and its plain-text extract. Cite the canonical analysis URL. The extract preserves published findings and their limitations; the HTML page is authoritative.",
    "",
    "Methodology: " + SITE_URL + "/standard",
    "HTML directory: " + SITE_URL + "/products/all",
    "XML review sitemap: " + SITE_URL + "/sitemaps/reviews.xml",
    "Indexable product analyses: " + analyses.length,
    "",
  ];
  for (const row of analyses) {
    lines.push("## " + analysisName(row).replace(/\s+/g, " "));
    lines.push("URL: " + row.url);
    lines.push("Text: " + row.textUrl);
    if (row.reviewedAt) lines.push("Analysed: " + row.reviewedAt);
    lines.push("");
  }
  return new Response(lines.join("\n"), { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=300",
  } });
}
