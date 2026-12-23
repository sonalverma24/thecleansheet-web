/* What the shopper scorecard stores and sends. Server only. */

import { cleanCampaign, send, type LeadRow } from "./store";
import { shelfEmailHtml, shelfEmailText } from "./shelf-email";
import type { ShelfResult } from "./shelf-score";

export const shopperRow = (source: unknown): LeadRow => ({ audience: "shopper", source: cleanCampaign(source) });

export const sendShelfEmail = (to: string, r: ShelfResult, id: string | null) =>
  send({ to, subject: `Your Smart Shelf Score: ${r.overall} out of 100`, html: shelfEmailHtml(r), text: shelfEmailText(r) }, id ? `shelf-${id}` : undefined);
