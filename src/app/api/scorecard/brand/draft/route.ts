import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { brandRow, parseLead } from "@/lib/scorecards/brand-leads";
import { parseAnswers } from "@/lib/scorecards/brand-readiness";
import { clearOldDrafts, saveDraft } from "@/lib/scorecards/store";

/* Every question is answered: hold the answers while the person signs in. */
export async function POST(req: Request) {
  if (!rateLimit(req, "scorecard-draft", 5)) return rateLimited();
  const body = await req.json().catch(() => null);
  const lead = parseLead(body?.lead);
  if ("error" in lead) return Response.json(lead, { status: 400 });
  const answers = parseAnswers(body?.answers);
  if (!answers) return Response.json({ error: "Some answers are missing" }, { status: 400 });

  after(clearOldDrafts);
  return Response.json({ id: await saveDraft(brandRow(lead), answers) });
}
