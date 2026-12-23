import { WHATSAPP_FOUNDER_COMMUNITY_URL } from "@/lib/site-links";
import { DISPLAY, GREY, INK, SANS, SITE, TEAL, resultEmailHtml, type EmailAction } from "./email-layout";
import { READINESS_DISCLAIMER, TIERS, openingFor, type ActionId, type ReadinessResult } from "./brand-readiness";

/* The email with a brand's score. It carries the whole result, so there is no result link to share or leak. */


const ACTIONS: Record<ActionId, EmailAction> = {
  community: { label: "Join the founder community", href: WHATSAPP_FOUNDER_COMMUNITY_URL, note: "Compare notes with founders on testing, claims and documentation." },
  call: { label: "Ask for a 20-minute call", href: "mailto:hello@thecleansheet.in?subject=Claim%20Readiness%20call", note: "We explain what the standard asks for. To stay independent, we don’t advise on how to fix your file." },
  pilot: { label: "Apply for the founding pilot", href: `${SITE}/for-brands#get-certified`, note: "There is no certification fee during the pilot. Applying does not guarantee a certification decision." },
};

const statusText = (g: ReadinessResult["gaps"][number]) =>
  g.priority ? "Resolve this before anything else" : g.status === "missing" ? "Missing or not sure" : "Partly in place";

export function readinessEmailHtml(r: ReadinessResult): string {
  const tier = TIERS[r.tier];
  const action = ACTIONS[tier.action];
  const gaps = r.gaps.map((g, i) => `
        <tr><td width="30" style="padding:12px 0;vertical-align:top;font-family:${SANS};font-size:14px;color:${TEAL};">${i + 1}</td><td style="padding:12px 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK};">${g.need}<br><span style="font-size:13px;color:${GREY};">${statusText(g)} · ${g.gates.map((x) => x.replace(/&/g, "&amp;")).join(", ")}</span></td></tr>`).join("");
  return resultEmailHtml(
    { label: "Your Claim Readiness Score", overall: r.overall, tier: tier.name, opening: openingFor(r), areas: r.areas, action, disclaimer: READINESS_DISCLAIMER },
    `    <tr><td class="pad" style="padding:32px 40px 0;">
      <div style="font-family:${DISPLAY};font-weight:300;font-size:22px;color:${INK};">${r.gaps.length ? "Your evidence checklist, in order" : "No gaps in your answers"}</div>
      <div style="font-family:${SANS};font-size:15px;line-height:1.6;color:${GREY};padding-top:6px;">${r.advice}</div>
      ${gaps ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">${gaps}</table>` : ""}
    </td></tr>`,
  );
}

export function readinessEmailText(r: ReadinessResult): string {
  const action = ACTIONS[TIERS[r.tier].action];
  return [
    `Your Claim Readiness Score: ${r.overall} out of 100 (${TIERS[r.tier].name})`,
    openingFor(r),
    r.areas.map((a) => `${a.name}: ${a.score}`).join("\n"),
    r.gaps.length
      ? `Your evidence checklist, in order\n${r.advice}\n${r.gaps.map((g, i) => `${i + 1}. ${g.need} (${statusText(g)})`).join("\n")}`
      : `No gaps in your answers\n${r.advice}`,
    `${action.label}: ${action.href}\n${action.note}`,
    READINESS_DISCLAIMER,
  ].join("\n\n");
}
