/* ────────────────────────────────────────────────────────────────
   /api/analyze — legacy wrapper kept for the admin product flow.
   Admin only: it runs paid model calls, so the caller is checked
   before the body is read or anything else happens.
   All logic lives in src/lib/review-engine.ts. The review tool
   itself uses /api/review. Output contract: STANDARD.md.
──────────────────────────────────────────────────────────────── */

import { runDeepScan, compactClaimFindings } from "@/lib/review-engine";
import { TransientModelError, busyResponse } from "@/lib/gemini";
import { requireAdmin } from "@/lib/admin-auth";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { MESSAGES } from "@/lib/analyser-x/copy";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

const outOfScope = () => Response.json({ type: "out_of_scope" });

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return Response.json({ error: auth.status === 401 ? "Unauthorized" : "Forbidden" }, { status: auth.status });
  }

  try {
    if (!rateLimit(req, "analyze", 8)) return rateLimited();

    const { query, claimFindings: rawClaimFindings } = await req.json();
    if (!query?.trim()) {
      return Response.json({ error: "No query provided" }, { status: 400 });
    }

    const result = await runDeepScan(String(query), compactClaimFindings(rawClaimFindings));

    if (result.type === "single") {
      return Response.json({ type: "single", scorecard: result.scorecard, verdict: result.verdict });
    }
    if (result.type === "comparison") {
      return Response.json({ type: "comparison", comparison: result.comparison });
    }
    if (result.type === "answer") {
      return Response.json({ type: "answer", answer: result.answer });
    }
    if (result.type === "needs-product") {
      return Response.json({ ...result, message: `${MESSAGES.needsProduct(result.brand)} ${MESSAGES.needsProductHint(result.brand)}` });
    }
    if (result.type === "unidentified") {
      return Response.json({ type: "unidentified", message: "I couldn't identify the product from this URL, so I haven't saved it." });
    }
    return outOfScope();
  } catch (err: unknown) {
    console.error("[analyze]", err instanceof Error ? err.message : err);
    if (err instanceof TransientModelError) return busyResponse();
    return outOfScope();
  }
}
