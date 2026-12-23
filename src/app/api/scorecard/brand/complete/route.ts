import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { brandRow, leadFromRow, noteCompleted, parseLead, sendResultEmail } from "@/lib/scorecards/brand-leads";
import { parseAnswers, scoreReadiness } from "@/lib/scorecards/brand-readiness";
import { account, loadDraft, overDailyLimit, parseId, saveCompletion } from "@/lib/scorecards/store";

/* Signed in: score the answers here, save the result to the account, and email it.
   The answers come from this browser, or from the held copy when they signed in from another one. */
export async function POST(req: Request) {
  if (!rateLimit(req, "scorecard-complete", 5)) return rateLimited();
  const who = await account();
  if (!who) return Response.json({ error: "Sign in to see your score" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const heldId = parseId(body?.id);
  const held = !body?.answers && heldId ? await loadDraft(heldId, "brand", who) : null;
  const answers = parseAnswers(held ? held.answers : body?.answers);
  if (!answers) return Response.json({ error: "Answers not found" }, { status: 404 });
  const lead = held ? leadFromRow(held) : parseLead(body?.lead);
  if ("error" in lead) return Response.json(lead, { status: 400 });

  const result = scoreReadiness(answers);
  const { id, outcome } = await saveCompletion(heldId, who, brandRow(lead), answers, result);
  const reply = { id, answers, lead: { brand: lead.brand }, to: who.email };
  if (outcome === "repeat") return Response.json({ ...reply, emailed: true });

  after(() => noteCompleted({ ...lead, email: who.email }, answers, result, outcome === "saved"));
  const emailed = !(await overDailyLimit(who.email)) && (await sendResultEmail(who.email, result, id));
  return Response.json({ ...reply, emailed });
}
