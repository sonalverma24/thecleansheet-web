import { BLOG_POSTS } from "@/lib/blog-posts";
import { SKIN_GUIDES } from "@/lib/skin-guides";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

/** Curated entry points, not a stale copy of the discontinued catalogue. */
export async function GET() {
  const lines = [
    "# The Clean Sheet",
    "",
    "> Independent, India-focused cosmetic product analyses. We examine ingredients, marketing claims, regulatory references and publicly available evidence.",
    "",
    "Editorial analyses are not regulatory approvals or product certifications. A claim with missing public evidence is not necessarily false.",
    "",
    "## Product and ingredient resources",
    "- [Product analyser](" + SITE_URL + "/products): Search for a product or submit its name or URL for analysis.",
    "- [All published product analyses](" + SITE_URL + "/products/all): Complete crawlable HTML directory of eligible analyses.",
    "- [Product analysis content feed](" + SITE_URL + "/llms-full.txt): Live list of canonical product pages and per-product plain-text evidence extracts.",
    "- [Review sitemap](" + SITE_URL + "/sitemaps/reviews.xml): Canonical, indexable analysis URLs.",
    "- [Brand directory](" + SITE_URL + "/brands): Browse analysed products by brand.",
    "- [Ingredient directory](" + SITE_URL + "/ingredients): Ingredient profiles and regulatory information.",
    "- [Verification registry](" + SITE_URL + "/verify): Verification information, distinct from editorial analysis.",
    "",
    "## About and methodology",
    "- [The Clean Sheet Standard](" + SITE_URL + "/standard)",
    "- [About](" + SITE_URL + "/about)",
    "",
    "## Articles",
    ...BLOG_POSTS.map((p) => "- [" + p.title + "](" + SITE_URL + "/blog/" + p.slug + ")"),
    "",
    "## Skin guides",
    ...SKIN_GUIDES.map((g) => "- [" + g.title + "](" + SITE_URL + "/learn/guides/" + g.slug + ")"),
    "",
    "## Full site index",
    "- [XML sitemap](" + SITE_URL + "/sitemap.xml)",
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
