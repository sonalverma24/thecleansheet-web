import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { brandRow, noteUnsavedStart, parseLead } from "@/lib/scorecards/brand-leads";
import { saveStart } from "@/lib/scorecards/store";

/* A brand gave its details and is starting the Claim Readiness Score. */
export async function POST(req: Request) {
  if (!rateLimit(req, "scorecard-start", 5)) return rateLimited();
  const lead = parseLead(await req.json().catch(() => null));
  if ("error" in lead) return Response.json(lead, { status: 400 });

  const id = await saveStart(brandRow(lead));
  if (!id) after(() => noteUnsavedStart(lead));
  return Response.json({ id });
}
