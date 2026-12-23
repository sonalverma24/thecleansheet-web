import { after } from "next/server";
import { rateLimit, rateLimited } from "@/lib/rate-limit";
import { parseShopper } from "@/lib/scorecards/shelf-leads";
import { saveStart } from "@/lib/scorecards/store";
import { recordSubscriber } from "@/lib/subscribers";

/* A shopper gave an email and is starting the Smart Shelf Score. The newsletter box joins the usual list. */
export async function POST(req: Request) {
  if (!rateLimit(req, "shelf-start", 5)) return rateLimited();
  const lead = parseShopper(await req.json().catch(() => null));
  if ("error" in lead) return Response.json(lead, { status: 400 });

  if (lead.newsletter) after(() => recordSubscriber({ email: lead.row.email, source: "Smart Shelf Score" }));
  return Response.json({ id: await saveStart(lead.row) });
}
