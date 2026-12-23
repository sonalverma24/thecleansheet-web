import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { parseShopper, sendShelfEmail } from "@/lib/scorecards/shelf-leads";
import { parseShelfAnswers, scoreShelf } from "@/lib/scorecards/shelf-score";
import { overDailyLimit, parseId, saveCompletion } from "@/lib/scorecards/store";

/* The last answer is in: score it here, save it, and email the result. */
export async function POST(req: Request) {
  if (!rateLimit(req, "shelf-complete", 5)) return rateLimited();
  const body = await req.json().catch(() => null);
  const lead = parseShopper(body?.lead);
  if ("error" in lead) return Response.json(lead, { status: 400 });
  const answers = parseShelfAnswers(body?.answers);
  if (!answers) return Response.json({ error: "Some answers are missing" }, { status: 400 });

  const result = scoreShelf(answers);
  const { id, outcome } = await saveCompletion(parseId(body?.id), lead.row, answers, result);
  if (outcome === "repeat") return Response.json({ emailed: true });

  const emailed = !(await overDailyLimit(lead.row.email)) && (await sendShelfEmail(lead.row.email, result, id));
  return Response.json({ emailed });
}
