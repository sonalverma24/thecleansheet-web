/* Shopper scorecard leads. Only shoppers who choose to give an email reach the server at all; someone who
   skips it is scored in their own browser and nothing is stored. */

import { parseSubscriber } from "@/lib/subscribers";
import { cleanCampaign, send, type LeadRow } from "./store";
import { shelfEmailHtml, shelfEmailText } from "./shelf-email";
import type { ShelfResult } from "./shelf-score";

export function parseShopper(input: unknown): { row: LeadRow; newsletter: boolean } | { error: string } {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const email = parseSubscriber(b.email)?.email;
  if (!email) return { error: "Enter a valid email address" };
  const newsletter = b.newsletter === true;
  return { newsletter, row: { audience: "shopper", email, source: cleanCampaign(b.source), marketing_consent_at: newsletter ? new Date().toISOString() : null } };
}

export const sendShelfEmail = (to: string, r: ShelfResult, id: string | null) =>
  send({ to, subject: `Your Smart Shelf Score: ${r.overall} out of 100`, html: shelfEmailHtml(r), text: shelfEmailText(r) }, id ? `shelf-${id}` : undefined);
