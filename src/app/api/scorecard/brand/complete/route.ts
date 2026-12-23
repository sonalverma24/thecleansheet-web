import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { brandRow, noteCompleted, parseLead, sendResultEmail } from "@/lib/scorecards/brand-leads";
import { parseAnswers, scoreReadiness } from "@/lib/scorecards/brand-readiness";
import { overDailyLimit, parseId, saveCompletion } from "@/lib/scorecards/store";

/* The last answer is in: score it here, save it, and email the result. */
export async function POST(req: Request) {
  if (!rateLimit(req, "scorecard-complete", 5)) return rateLimited();
  const body = await req.json().catch(() => null);
  const lead = parseLead(body?.lead);
  if ("error" in lead) return Response.json(lead, { status: 400 });
  const answers = parseAnswers(body?.answers);
  if (!answers) return Response.json({ error: "Some answers are missing" }, { status: 400 });

  const result = scoreReadiness(answers);
  const { id, outcome } = await saveCompletion(parseId(body?.id), brandRow(lead), answers, result);
  if (outcome === "repeat") return Response.json({ id, emailed: true });

  after(() => noteCompleted(lead, answers, result, outcome === "saved"));
  const emailed = !(await overDailyLimit(lead.email)) && (await sendResultEmail(lead.email, result, id));
  return Response.json({ id, emailed });
}
