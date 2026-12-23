import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { shopperRow } from "@/lib/scorecards/shelf-leads";
import { parseShelfAnswers } from "@/lib/scorecards/shelf-score";
import { clearOldDrafts, saveDraft } from "@/lib/scorecards/store";

/* Every question is answered: hold the answers while the person signs in. */
export async function POST(req: Request) {
  if (!rateLimit(req, "shelf-draft", 5)) return rateLimited();
  const body = await req.json().catch(() => null);
  const answers = parseShelfAnswers(body?.answers);
  if (!answers) return Response.json({ error: "Some answers are missing" }, { status: 400 });

  after(clearOldDrafts);
  return Response.json({ id: await saveDraft(shopperRow(body?.lead?.source), answers) });
}
