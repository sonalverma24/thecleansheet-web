import { parseShelfAnswers, scoreShelf } from "@/lib/scorecards/shelf-score";
import { account, lastResult } from "@/lib/scorecards/store";

/* The signed-in shopper's last score and the habit they were given, for the start screen. */
export async function GET() {
  const who = await account();
  const last = who && (await lastResult("shopper", who));
  const answers = parseShelfAnswers(last?.answers);
  const body = last && answers ? { overall: last.overall, at: last.at, answers, to: who!.email, habit: scoreShelf(answers).habit?.title ?? null } : null;
  return Response.json({ last: body }, { headers: { "Cache-Control": "private, no-store" } });
}
