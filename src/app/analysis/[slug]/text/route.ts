import { getStoredReview } from "@/lib/product-review-engine";
import { cataloguePathFor } from "@/lib/catalogue-dedupe";
import { reviewToScorecard } from "@/lib/review-to-scorecard";
import { unratedInputOf, unratedKindOf } from "@/lib/unrated-kind";
import { ANALYSER_FLAGS, isFlagOn } from "@/lib/analyser-flags";
import { keepOutOfSearch, layoutFor, pillsFor } from "@/lib/pills-for-review";
import { formatAnalysisText, editorialHtmlToText } from "@/lib/analysis-text-format";
import { DERMA_CO_BPO_BODY } from "@/components/editorial/derma-co-bpo-body";
import { absoluteUrl } from "@/lib/seo";
import { TIER_STYLES } from "@/components/scorecards/pillar-ui";

export const dynamic = "force-dynamic";

const notPublished = () => new Response("Published analysis not found.", {
  status: 404, headers: { "Cache-Control": "no-store" },
});

/** Public text companion to the canonical page, not an alternative verdict.
 * Check publication/noindex rules again on every request, including direct URLs.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) return notPublished();
  const result = await getStoredReview(slug, { strict: true });
  if (!result || result.type !== "product-review") return notPublished();
  const { review, verdict } = result;
  if (unratedKindOf(unratedInputOf(review)) || cataloguePathFor(review.brand, review.productName)) return notPublished();

  const pillsOn = isFlagOn(ANALYSER_FLAGS.pillsPage);
  const layoutOn = pillsOn || isFlagOn(ANALYSER_FLAGS.newLayout);
  const { product, model } = pillsOn ? pillsFor(review, verdict)
    : layoutOn ? layoutFor(review, verdict)
    : { ...reviewToScorecard(review, verdict), model: null };
  if (pillsOn && model && keepOutOfSearch(model.pill.key)) return notPublished();

  const url = absoluteUrl("/analysis/" + encodeURIComponent(slug));
  const text = slug === "the-derma-co-2-5-benzoyl-peroxide-gel-face-wash"
    ? "URL: " + url + "\nAnalysed: " + product.analyzedAt + "\n\n" + editorialHtmlToText(DERMA_CO_BPO_BODY)
    : formatAnalysisText(product, url, model, pillsOn ? undefined : TIER_STYLES[verdict.tier].label);
  return new Response(text, { headers: {
    "Content-Type": "text/plain; charset=utf-8",
    "Link": "<" + url + ">; rel=\"canonical\"",
    "Cache-Control": "public, max-age=0, s-maxage=300",
  } });
}
