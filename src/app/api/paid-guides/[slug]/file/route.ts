import { ownsGuide } from "@/lib/guide-purchases";
import { NO_STORE, paidGuideRequest, refuse } from "@/lib/paid-guide-request";
import { PAID_GUIDES_BUCKET } from "@/lib/paid-guides";
import { createAdminClient } from "@/lib/supabase/admin";

/* The only way to the PDF. The purchase is checked on every request, and the file is sent by this route
   rather than by a signed link, because a link would work for anyone it was forwarded to. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const ctx = await paidGuideRequest(params);
  if (ctx instanceof Response) return ctx;
  const { guide, user } = ctx;
  if (!user) return refuse("signin_required", 401);
  try {
    if (!(await ownsGuide(user, guide.slug))) return refuse("purchase_required", 403);
  } catch (e) {
    console.error("[paid-guides] file", e);
    return refuse("unavailable", 502);
  }
  const { data, error } = await createAdminClient().storage.from(PAID_GUIDES_BUCKET).download(guide.file);
  if (error || !data) {
    console.error("[paid-guides] file", error);
    return refuse("unavailable", 502);
  }
  const disposition = new URL(req.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(data.stream(), {
    headers: {
      ...NO_STORE,
      "Content-Type": "application/pdf",
      "Content-Length": String(data.size),
      "Content-Disposition": `${disposition}; filename="${guide.downloadName}"`,
      "X-Robots-Tag": "noindex",
    },
  });
}
