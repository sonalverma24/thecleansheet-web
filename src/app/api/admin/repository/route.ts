/* Admin-only management for the engine's stored product reviews (Supabase
   public.product_reviews). Gated to ADMIN_EMAILS, same pattern as the reviews
   export route. Powers /admin/repository:
     - GET               → list recent stored reviews (for the UI)
     - POST set-image     → fix + pin a review's image (locks it against re-review)
     - POST unlock-image  → release the pin so auto-resolution resumes
     - POST delete        → remove a review row entirely
   The write happens on the server under the service-role client; the admin only
   supplies the slug + URL from the browser. */
import { bustCatalogueCache } from "@/lib/data-cache";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { invalidateReviewCache } from "@/lib/product-review-engine";
import { findProductReviewImage } from "@/lib/product-image";
import { upsertVerifiedProduct } from "@/lib/verified-store";
import type { DerivedVerdict, ProductImageSource, ProductReview } from "@/lib/product-review-types";

export const maxDuration = 60;

type ReviewImageFields = {
  imageUrl?: string | null;
  imageSource?: ProductImageSource;
  imageConfidence?: number | null;
  imageLocked?: boolean;
};

async function requireAdmin(): Promise<{ ok: true; email: string } | { ok: false; status: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, status: 401 };
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase());
  if (!admins.includes(user.email.toLowerCase())) return { ok: false, status: 403 };
  return { ok: true, email: user.email };
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: "unauthorized" }, { status: auth.status });

  const { data, error } = await createAdminClient()
    .from("product_reviews")
    // Image provenance (source/confidence/locked) lives inside the result JSON;
    // pull just those fields via JSON selectors so the audit column is cheap.
    .select(
      "product_slug, product_name, brand, image_url, reviewed_at, " +
      "image_source:result->review->>imageSource, " +
      "image_confidence:result->review->>imageConfidence, " +
      "image_locked:result->review->>imageLocked, " +
      "first_ingredient:result->review->inciIngredients->>0",
    )
    .order("reviewed_at", { ascending: false })
    .limit(400);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ rows: data ?? [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: "unauthorized" }, { status: auth.status });

  const body = (await req.json()) as { action?: string; slug?: string; imageUrl?: string };
  const action = body.action;
  const slug = body.slug?.trim();
  if (!slug) return NextResponse.json({ error: "slug required" }, { status: 400 });

  const db = createAdminClient();

  if (action === "set-image") {
    const imageUrl = String(body.imageUrl ?? "").trim();
    if (!/^https?:\/\//i.test(imageUrl)) {
      return NextResponse.json({ error: "a valid http(s) image URL is required" }, { status: 400 });
    }
    const { data, error } = await db
      .from("product_reviews").select("result").eq("product_slug", slug).maybeSingle();
    if (error || !data) return NextResponse.json({ error: error?.message ?? "review not found" }, { status: 404 });

    // Pin the admin's choice: lock it and tag the source so a fresh re-review
    // reuses it (see getPinnedImage in the engine) instead of re-resolving.
    const result = data.result as { review?: ReviewImageFields } | null;
    if (result?.review) {
      result.review.imageUrl = imageUrl;
      result.review.imageSource = "manual";
      result.review.imageConfidence = null;
      result.review.imageLocked = true;
    }
    const { error: upErr } = await db
      .from("product_reviews").update({ image_url: imageUrl, result }).eq("product_slug", slug);
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

    invalidateReviewCache(slug);
    return NextResponse.json({ ok: true, action, slug, imageUrl });
  }

  if (action === "retry-image") {
    const { data, error } = await db
      .from("product_reviews").select("result").eq("product_slug", slug).maybeSingle();
    if (error || !data) return NextResponse.json({ error: error?.message ?? "review not found" }, { status: 404 });

    const stored = data.result as { type?: string; review?: ProductReview; verdict?: DerivedVerdict } | null;
    if (!stored || stored.type !== "product-review" || !stored.review || !stored.verdict) {
      return NextResponse.json({ error: "product review not found" }, { status: 404 });
    }
    if (stored.review.imageUrl) {
      return NextResponse.json({ error: "review already has an image" }, { status: 409 });
    }
    if (stored.review.imageLocked) {
      return NextResponse.json({ error: "image is pinned; unpin it before retrying" }, { status: 409 });
    }

    const retryAt = new Date().toISOString();
    const pick = await findProductReviewImage(
      stored.review.brand,
      stored.review.productName,
      stored.review.productPageUrl ?? stored.review.productPageChecks?.[0]?.sourceUrl,
    );
    const review = {
      ...stored.review,
      imageRetryAt: retryAt,
      ...(pick ? {
        imageUrl: pick.url,
        imageSource: pick.source,
        imageConfidence: pick.confidence,
        imageLocked: false,
      } : {}),
    };
    const result = { ...stored, review };
    const { error: updateError } = await db
      .from("product_reviews")
      .update({ image_url: pick?.url ?? null, result })
      .eq("product_slug", slug);
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });

    invalidateReviewCache(slug);
    if (pick && stored.verdict.status === "approved") {
      await upsertVerifiedProduct({
        slug: review.productSlug ?? slug,
        productName: review.productName,
        brand: review.brand,
        score: review.scores.total,
        scoreLabel: review.scores.label,
        integrityScore: null,
        imageUrl: pick.url,
        summary: review.verdict?.cleanSheetTakeaway || review.priceInsight || "",
        usageGuidance: null,
        verifiedAt: review.reviewedAt || retryAt,
        methodologyVersion: review.methodologyVersion ?? "",
      });
    }
    return NextResponse.json({ ok: true, action, slug, found: !!pick, imageUrl: pick?.url ?? null, imageSource: pick?.source ?? null });
  }

  if (action === "unlock-image") {
    // Release the pin so the next re-review resolves the image automatically again.
    const { data, error } = await db
      .from("product_reviews").select("result").eq("product_slug", slug).maybeSingle();
    if (error || !data) return NextResponse.json({ error: error?.message ?? "review not found" }, { status: 404 });

    const result = data.result as { review?: ReviewImageFields } | null;
    if (result?.review) result.review.imageLocked = false;
    const { error: upErr } = await db
      .from("product_reviews").update({ result }).eq("product_slug", slug);
    if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });

    invalidateReviewCache(slug);
    return NextResponse.json({ ok: true, action, slug });
  }

  if (action === "delete") {
    const { error: delErr } = await db.from("product_reviews").delete().eq("product_slug", slug);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });
    invalidateReviewCache(slug);
    // Take it off every page now (product page, listings, home shelf), not at the next redeploy.
    revalidatePath("/", "layout");
    bustCatalogueCache();
    return NextResponse.json({ ok: true, action, slug });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
