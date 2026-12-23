import { DISPLAY, GREY, INK, SANS, SITE, TEAL, resultEmailHtml } from "./email-layout";
import { SHELF_DISCLAIMER, SHELF_TIERS, type ShelfResult } from "./shelf-score";

const HABIT_HEADING = "The one habit to change first";
const NO_HABIT = { title: "Nothing to fix.", how: "You gave the strongest answer to every question. Pass one habit on to a friend." };

export function shelfEmailHtml(r: ShelfResult): string {
  const tier = SHELF_TIERS[r.tier];
  const habit = r.habit ?? NO_HABIT;
  const extras = r.extras.map((x) => `
      <div style="font-family:${SANS};font-size:15px;line-height:1.6;padding-top:14px;"><a href="${SITE}${x.href}" style="color:${TEAL};">${x.label}</a><br><span style="font-size:14px;color:${GREY};">${x.note}</span></div>`).join("");
  return resultEmailHtml(
    { label: "Your Smart Shelf Score", overall: r.overall, tier: tier.name, opening: tier.opening, areas: r.areas, action: { ...tier.action, href: `${SITE}${tier.action.href}` }, disclaimer: SHELF_DISCLAIMER },
    `    <tr><td class="pad" style="padding:32px 40px 0;">
      <div style="font-family:${SANS};font-size:14px;color:${GREY};">${HABIT_HEADING}</div>
      <div style="font-family:${DISPLAY};font-weight:300;font-size:24px;line-height:1.25;color:${INK};padding-top:4px;">${habit.title}</div>
      <div style="font-family:${SANS};font-size:16px;line-height:1.6;color:${INK};padding-top:8px;">${habit.how}</div>${extras}
    </td></tr>`,
  );
}

export function shelfEmailText(r: ShelfResult): string {
  const tier = SHELF_TIERS[r.tier];
  const habit = r.habit ?? NO_HABIT;
  return [
    `Your Smart Shelf Score: ${r.overall} out of 100 (${tier.name})`,
    tier.opening,
    r.areas.map((a) => `${a.name}: ${a.score}`).join("\n"),
    `${HABIT_HEADING}\n${habit.title} ${habit.how}`,
    ...[tier.action, ...r.extras].map((x) => `${x.label}: ${SITE}${x.href}\n${x.note}`),
    SHELF_DISCLAIMER,
  ].join("\n\n");
}
