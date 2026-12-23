import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { sendShelfEmail, shopperRow } from "@/lib/scorecards/shelf-leads";
import { parseShelfAnswers, scoreShelf } from "@/lib/scorecards/shelf-score";
import { account, lastResult, loadDraft, overDailyLimit, parseId, saveCompletion } from "@/lib/scorecards/store";

/* Signed in: score the answers here, save the result to the account, and email it.
   The answers come from this browser, or from the held copy when they signed in from another one. */
export async function POST(req: Request) {
  if (!rateLimit(req, "shelf-complete", 5)) return rateLimited();
  const who = await account();
  if (!who) return Response.json({ error: "Sign in to see your score" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const heldId = parseId(body?.id);
  const held = !body?.answers && heldId ? await loadDraft(heldId, "shopper", who) : null;
  const answers = parseShelfAnswers(held ? held.answers : body?.answers);
  if (!answers) return Response.json({ error: "Answers not found" }, { status: 404 });

  const result = scoreShelf(answers);
  const last = await lastResult("shopper", who, heldId);
  const { id, outcome } = await saveCompletion(heldId, who, shopperRow(held ? held.source : body?.lead?.source), answers, result);
  const reply = { id, answers, to: who.email, previous: last && { overall: last.overall, at: last.at } };
  if (outcome === "repeat") return Response.json({ ...reply, emailed: true });

  const emailed = !(await overDailyLimit(who.email)) && (await sendShelfEmail(who.email, result, id));
  return Response.json({ ...reply, emailed });
}
