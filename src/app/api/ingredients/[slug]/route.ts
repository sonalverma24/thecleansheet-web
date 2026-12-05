import { NextResponse } from "next/server";
import { getDirectoryIngredientBySlug } from "@/lib/ingredient-directory";
import { toDetail } from "@/lib/ingredient-directory-rows";

/* GET /api/ingredients/<slug>: one ingredient's full record for the /ingredients detail panel, which no longer ships every
   record inside the page (src/lib/ingredient-directory-rows.ts says why). Same lookup as the ingredient page: curated core
   first, then discovered rows. Read-only, public data, cached at the edge for five minutes like the pages that show it.

   A database error answers 503 and is not cached, so a blip never caches a "not found"; the panel then offers the full
   ingredient page instead. */

export const runtime = "nodejs";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,200}$/;
const HEADERS = { "X-Robots-Tag": "noindex" };

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return NextResponse.json({ error: "not found" }, { status: 404, headers: HEADERS });
  try {
    const ing = await getDirectoryIngredientBySlug(slug, { strict: true });
    if (!ing) return NextResponse.json({ error: "not found" }, { status: 404, headers: { ...HEADERS, "Cache-Control": "public, s-maxage=300" } });
    return NextResponse.json(toDetail(ing), {
      headers: { ...HEADERS, "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" },
    });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { ...HEADERS, "Cache-Control": "no-store" } });
  }
}
