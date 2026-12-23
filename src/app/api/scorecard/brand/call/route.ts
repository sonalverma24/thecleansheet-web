import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { noteCallRequest, saveCallRequest, undoCallRequest } from "@/lib/scorecards/brand-leads";
import { parseId } from "@/lib/scorecards/store";

/* A brand that finished the scorecard asked for a call. */
export async function POST(req: Request) {
  if (!rateLimit(req, "scorecard-call", 5)) return rateLimited();
  const id = parseId((await req.json().catch(() => null))?.id);
  if (!id) return Response.json({ error: "Unknown scorecard" }, { status: 400 });

  const saved = await saveCallRequest(id);
  if (!saved.ok) return Response.json({ error: "Could not send the request" }, { status: 502 });
  // Only say it was sent once the owner has actually been told.
  if (saved.first && !(await noteCallRequest(saved.lead))) {
    await undoCallRequest(id);
    return Response.json({ error: "Could not send the request" }, { status: 502 });
  }
  return Response.json({ success: true });
}
