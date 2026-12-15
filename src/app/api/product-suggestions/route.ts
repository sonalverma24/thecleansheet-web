/* GET /api/product-suggestions?q=… — type-ahead for the analyser's search box.

   Read only: matches what has been typed against products we have already analysed (src/lib/product-suggest.ts) and offers only those their page would serve:
   current rubric, not retracted, a cosmetic, and a row that names a product rather than only its brand. Both reads are cached for five minutes, so a keystroke
   costs the database nothing most of the time. Nothing is analysed or saved. */

import { getBrandCatalogue } from "@/lib/analysed-catalogue";
import { getUnratedSlugs, isAcceptedRubricRev, RETRACTED_SLUGS } from "@/lib/product-review-engine";
import { typeaheadMatches } from "@/lib/product-suggest";
import { resultNamesNoProduct } from "@/lib/specific-product";
import { rateLimit, rateLimited } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!rateLimit(req, "product-suggestions", 120)) return rateLimited();
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 120);
  const [catalogue, unrated] = await Promise.all([getBrandCatalogue(), getUnratedSlugs()]);
  const suggestions = typeaheadMatches(
    catalogue.rows,
    q,
    (row) => isAcceptedRubricRev(row.rubricRev) && !RETRACTED_SLUGS.has(row.slug) && !unrated.has(row.slug) && !resultNamesNoProduct(row.name, row.brand),
  );
  return Response.json({ suggestions }, { headers: { "Cache-Control": "private, max-age=60" } });
}
