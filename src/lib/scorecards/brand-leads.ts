/* Brand scorecard leads: what is accepted, how it is stored, and the emails sent. Server only.

   Anyone can reach these routes, so nothing sent in is trusted: fields are length-limited, the score is
   always worked out here from the answers, and the email to the brand never repeats free text they typed
   (otherwise the form could be used to send someone else a message of the sender's choosing).

   A database failure must not cost the brand its result or us the lead: the result is still emailed, and
   the owner's note carries the details. */

import { escapeHtml, parseSubscriber } from "@/lib/subscribers";
import { PRODUCT_TYPES, QUESTIONS, TIERS, type Answers, type ReadinessResult } from "./brand-readiness";
import { readinessEmailHtml, readinessEmailText } from "./brand-email";
import { cleanCampaign, scorecardTable, send, type LeadRow } from "./store";

const OWNER = "sonal@thecleansheet.in";

export interface BrandLead {
  email: string; name: string; brand: string; productType: string; phone: string; marketing: boolean; source: string;
}

const line = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";

export function parseLead(input: unknown): BrandLead | { error: string } {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = line(b.name, 80);
  const brand = line(b.brand, 80);
  const productType = line(b.productType, 40);
  const email = parseSubscriber(b.email)?.email;
  if (!name) return { error: "Enter your name" };
  if (!email) return { error: "Enter a valid email address" };
  if (!brand) return { error: "Enter your brand name" };
  if (!(PRODUCT_TYPES as readonly string[]).includes(productType)) return { error: "Choose a product type" };
  return {
    email, name, brand, productType,
    phone: line(b.phone, 24).replace(/[^0-9+() -]/g, ""),
    marketing: b.marketing === true,
    source: cleanCampaign(b.source),
  };
}

export const brandRow = (lead: BrandLead): LeadRow => ({
  audience: "brand", email: lead.email, name: lead.name, brand: lead.brand, product_type: lead.productType,
  phone: lead.phone || null, source: lead.source,
  marketing_consent_at: lead.marketing ? new Date().toISOString() : null,
});

export type CallOutcome = { ok: true; first: boolean; lead: { email: string; name: string; brand: string; phone: string | null } } | { ok: false };

export async function saveCallRequest(id: string): Promise<CallOutcome> {
  const cols = "email, name, brand, phone";
  try {
    const { data, error } = await scorecardTable().update({ call_requested_at: new Date().toISOString() })
      .eq("id", id).eq("audience", "brand").not("completed_at", "is", null).is("call_requested_at", null).select(cols);
    if (error) throw new Error(error.message);
    if (data.length > 0) return { ok: true, first: true, lead: data[0] };
    const { data: seen, error: readError } = await scorecardTable().select(cols).eq("id", id).not("call_requested_at", "is", null);
    if (readError) throw new Error(readError.message);
    return seen.length > 0 ? { ok: true, first: false, lead: seen[0] } : { ok: false };
  } catch (e) {
    console.error("[scorecard] call request not saved", e);
    return { ok: false };
  }
}

/** The owner could not be told, so let the brand ask again. */
export async function undoCallRequest(id: string): Promise<void> {
  try {
    await scorecardTable().update({ call_requested_at: null }).eq("id", id);
  } catch (e) {
    console.error("[scorecard] call request not cleared", e);
  }
}

export const sendResultEmail = (to: string, r: ReadinessResult, id: string | null) =>
  send({ to, subject: `Your Claim Readiness Score: ${r.overall} out of 100`, html: readinessEmailHtml(r), text: readinessEmailText(r) }, id ? `readiness-${id}` : undefined);

export function ownerNoteHtml(title: string, rows: [string, string][]): string {
  const cells = rows.map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#767373;vertical-align:top">${escapeHtml(k)}</td><td style="padding:6px 0;color:#262525">${escapeHtml(v)}</td></tr>`).join("");
  return `<div style="font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5"><h2 style="font-size:18px;color:#1D5550">${escapeHtml(title)}</h2><table style="border-collapse:collapse">${cells}</table></div>`;
}

const contactRows = (l: { name: string; email: string; brand: string; phone: string | null }): [string, string][] =>
  [["Name", l.name], ["Email", l.email], ["Brand", l.brand], ["Phone", l.phone || "Not given"]];

export function noteCompleted(lead: BrandLead, answers: Answers, r: ReadinessResult, saved: boolean): Promise<boolean> {
  const label = (id: string) => QUESTIONS.find((q) => q.id === id)?.options.find((o) => o.value === answers[id])?.label ?? "";
  return send({
    to: OWNER, reply_to: lead.email,
    subject: `Brand scorecard: ${lead.brand}, ${r.overall}/100`,
    html: ownerNoteHtml(`${lead.brand}: ${r.overall}/100, ${TIERS[r.tier].name}`, [
      ...contactRows(lead),
      ["Product type", lead.productType],
      ["Stage", label("stage")], ["Reason", label("reason")], ["Products", label("count")],
      ["Areas", r.areas.map((a) => `${a.name} ${a.score}`).join(", ")],
      ["Top gaps", r.gaps.slice(0, 3).map((g) => g.need).join("; ") || "None"],
      ["Agreed to further emails", lead.marketing ? "Yes" : "No"],
      ["Source", lead.source || "Not known"],
      ...(saved ? [] : [["Warning", "This was NOT saved in the database. Keep this email."] as [string, string]]),
    ]),
  });
}

export const noteUnsavedStart = (lead: BrandLead) =>
  send({ to: OWNER, reply_to: lead.email, subject: `Brand scorecard started, not saved: ${lead.brand}`, html: ownerNoteHtml("Started, but NOT saved in the database. Keep this email.", contactRows(lead)) });

export const noteCallRequest = (lead: { email: string; name: string; brand: string; phone: string | null }) =>
  send({ to: OWNER, reply_to: lead.email, subject: `Call requested: ${lead.brand}`, html: ownerNoteHtml("A brand asked for a 20-minute call. Reply to this email to set a time.", contactRows(lead)) });
