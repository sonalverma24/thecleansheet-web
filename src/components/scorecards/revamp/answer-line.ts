/* The one plain sentence at the top of the revamped product page. It rewords the decision's own main reason (the rule that set the colour) and never adds
   a fact, a verdict or a colour of its own. A reason it does not recognise, or one an admin has rewritten, is shown exactly as it is. Pure. */

import type { ProductScorecard } from "@/data/brands/types";
import type { PillsPageModel } from "@/lib/pills-page";

export interface AnswerLine { headline: string; detail: string | null }
type Model = Pick<PillsPageModel, "take" | "decision" | "details">;

const LONGEST_QUOTE = 70;
const trimEnd = (t: string): string => t.trim().replace(/[.!,;:\s]+$/, "");
const clip = (t: string, n: number): string => {
  const c = trimEnd(t);
  return c.length <= n ? c : `${trimEnd(c.slice(0, n).replace(/\s+\S*$/, "")).replace(/[\s&-]+$/, "")}…`;
};
const list = (xs: string[]): string => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** "BHA (Butylated Hydroxyanisole)" stays; "Ethylhexyl Methoxycinnamate (octinoxate)" is known by the shorter name on the pack and in the news. */
const plainName = (name: string): string => (/octinoxate|^ethylhexyl methoxycinnamate$/i.test(name) ? "octinoxate" : /^[A-Z][a-z]/.test(name) ? name.trim().charAt(0).toLowerCase() + name.trim().slice(1) : name.trim());
/** A claim printed in capitals on the pack, in ordinary letters. */
const calm = (t: string): string => (t === t.toUpperCase() && /[A-Z]{4}/.test(t) ? t.charAt(0) + t.slice(1).toLowerCase() : t);
const oneLine = (t: string): string => t.replace(/\s+/g, " ").trim();

/** Our five checks as a shopper would say them. */
const AREA: Record<string, string> = {
  "ingredient safety": "ingredient safety", "formula logic": "the formula", "claims evidence": "proof for its claims", "test transparency": "sharing its tests", "consumer clarity": "clear labelling",
};
const areasIn = (t: string): string[] => Object.keys(AREA).filter((k) => t.toLowerCase().includes(k)).map((k) => AREA[k]);

function green(product: Pick<ProductScorecard, "claimsCheck">, reason: string): AnswerLine {
  const claims = product.claimsCheck ?? [];
  const n = claims.filter((c) => c.decision === "Publicly supported").length;
  const of = claims.length;
  const backing = !n ? "" : n === of ? (of === 1 ? " Its one claim has public support." : ` ${of === 2 ? "Both" : `All ${of}`} claims have public support.`) : ` ${n} of its ${of} claims ${n === 1 ? "has" : "have"} public support.`;
  const m = reason.match(/among the (\d+) of (\d+) listed ingredients/);
  const flagged = claims.filter((c) => c.flag).length;
  const still = flagged ? ` ${flagged} still ${flagged === 1 ? "needs" : "need"} a report.` : "";
  return {
    headline: `We found no banned or flagged ingredients.${backing}${still}`,
    detail: m && m[1] !== m[2] ? `We hold safety data on ${m[1]} of its ${m[2]} ingredients.` : null,
  };
}

export function answerLine(model: Model, product: Pick<ProductScorecard, "claimsCheck">): AnswerLine {
  const reason = oneLine(model.take.reason);
  const as = (headline: string, detail: string | null = null): AnswerLine => ({ headline, detail });
  if (!reason) return as(model.decision.meaning);
  // The rule behind the sentence. None: an admin wrote it, so it is not touched.
  const rule = model.decision.reasons.find((r) => oneLine(r.text) === reason)?.ruleId;
  const [, text, source] = reason.match(/^(.*?)\s+(Found in the ingredient list .*)$/) ?? [null, reason, null];

  switch (rule) {
    case "support.safety_clear":
      return green(product, reason);

    case "caution.claim_gap": {
      const many = reason.match(/^(\d+) claims are not backed by a test .*?for example (?:the .+? part of )?“(.+)”\.?$/);
      const quoted = many?.[2] ?? reason.match(/^One claim, (?:the .+? part of )?“(.+)”, is not backed by a test/)?.[1];
      if (!quoted) break;
      const claim = calm(quoted);
      const part = reason.match(/(?:^One claim|for example),? (the .+? part) of “/)?.[1];
      if (part && !many) return as(`We found no public test for ${part} of one claim.`, `“${clip(claim, 110)}”`);
      if (/^clinically (proven|tested)/i.test(claim)) return as(`It says “${clip(claim, LONGEST_QUOTE)}”, but we found no public test behind it.`);
      const others = many ? Number(many[1]) - 1 : 0;
      const rest = others ? ` or ${others} other ${others === 1 ? "claim" : "claims"}` : "";
      return trimEnd(claim).length <= LONGEST_QUOTE
        ? as(`We found no public test for “${trimEnd(claim)}”${rest}.`)
        : as(`We found no public test for ${many ? `${many[1]} of its claims` : "one of its claims"}.`, `${many ? "For example, " : ""}“${clip(claim, 110)}”`);
    }

    case "caution.rows": {
      const areas = areasIn(reason);
      if (!areas.length) break;
      return as(areas.length === 5 ? "It’s fair, not strong, on all five of our checks." : `It’s fair, not strong, on ${list(areas)}.`);
    }
    case "block.rows": {
      const areas = areasIn(reason);
      return areas.length ? as(`It’s weak on ${list(areas)}.`) : as(reason);
    }

    case "caution.soft_adverse": {
      const pores = reason.match(/commonly rated comedogenic: (.+?)\. May not suit/i);
      if (pores) return as(`Contains ${list(pores[1].split(/,\s*/).map((n) => n.replace(/theobroma cacao/i, "cocoa")))}, which may clog acne-prone skin.`);
      const releaser = reason.match(/Formaldehyde-releaser: (.+)$/i);
      if (releaser) return as(`Contains ${trimEnd(releaser[1]).replace(/^dmdm/i, "DMDM")}, a preservative that slowly releases formaldehyde.`);
      const d5 = reason.match(/(Cyclopentasiloxane): D5 bioaccumulates in aquatic environment/i);
      if (d5) return as("Contains cyclopentasiloxane, a silicone that builds up in rivers and seas.");
      break;
    }
    case "caution.audience":
      if (/is added fragrance, a common contact allergen/i.test(reason)) return as("Contains added fragrance, a common allergen for sensitive skin.");
      break;
    case "caution.catch_all": {
      const split = reason.match(/^The list shows (“.+?”) on its own after (“.+?”), so the source may have split/);
      if (split) return as("One ingredient name may be split in two in the list we read.", `It shows ${split[1]} on its own after ${split[2]}.`);
      const entry = reason.match(/unnamed entry \((.+?)\)/)?.[1];
      return as("Part of the formula isn’t disclosed.", entry ? `The ingredient list has an unnamed entry: “${entry}”.` : null);
    }
    case "caution.boundary":
      return as("Some of its wording goes further than a cosmetic can say in India.", "Treat it as a cosmetic benefit, not a treatment.");
    case "caution.spf_low": {
      const spf = reason.match(/^SPF (\d+)/)?.[1];
      return spf ? as(`SPF ${spf} is too low for a day outdoors in India.`, "We treat SPF 30 as the minimum for daily outdoor use.") : as(reason);
    }

    case "block.marine": {
      const name = text!.match(/^(.+?) is a UV filter linked to harm/)?.[1];
      return name ? as(`Contains ${plainName(name)}, a UV filter linked to harm to coral reefs and marine life.`, source) : as(text!, source);
    }
    case "block.endocrine": {
      const name = text!.match(/^(.+?) is flagged as a hormone disruptor/)?.[1];
      return name ? as(`Contains ${plainName(name)}, which is flagged as a hormone disruptor.`, source) : as(text!, source);
    }
    case "block.prohibited": {
      const m = text!.match(/^(.+?) is prohibited in cosmetics in (.+?)\.?$/);
      return m ? as(`Contains ${plainName(m[1])}, which is banned in cosmetics in ${m[2]}.`, source) : as(text!, source);
    }
    case "block.fairness":
      return as("It makes a skin-whitening claim, which India’s advertising code treats as misleading.");
    case "block.contradicted": {
      const m = reason.match(/^The product says “(.+?)”, but its ingredient list includes (.+?) \((from .+)\)\.?$/);
      return m ? as(`It says “${m[1]}”, but its ingredient list includes ${plainName(m[2])}${/\bomc\b/i.test(m[1]) && plainName(m[2]) === "octinoxate" ? " (OMC)" : ""}.`, `Read ${m[3]}.`) : as(reason);
    }
  }
  return as(text!, source);
}
