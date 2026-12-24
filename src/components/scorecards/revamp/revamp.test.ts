import { describe, expect, it } from "vitest";
import type { ProductScorecard } from "@/data/brands/types";
import { reportHref, reportedProduct } from "@/lib/contact-form";
import { alternativesFor, jobOf, type Tile } from "./alternatives";
import { answerLine } from "./answer-line";
import { indianSkin } from "./indian-skin";

const line = (ruleId: string, text: string, claims: string[] = []) =>
  answerLine(
    { take: { reason: text }, decision: { meaning: "", reasons: [{ ruleId, kind: "caution", text }] }, details: null } as unknown as Parameters<typeof answerLine>[0],
    { claimsCheck: claims.map((decision) => ({ claim: "c", decision })) } as unknown as ProductScorecard,
  );

describe("answerLine", () => {
  it("names the claim, and counts the others", () => {
    expect(line("caution.claim_gap", "4 claims are not backed by a test on this product that we could find publicly, for example “Fades Dark Spots”.").headline).toBe("We found no public test for “Fades Dark Spots” or 3 other claims.");
    expect(line("caution.claim_gap", "One claim, “Clinically Proven”, is not backed by a test on this product that we could find publicly.").headline).toBe("It says “Clinically Proven”, but we found no public test behind it.");
  });
  it("says how much of a green product's list we could check", () => {
    const a = line("support.safety_clear", "No prohibited or flagged ingredient among the 10 of 13 listed ingredients our screen checked.", ["Publicly supported", "Publicly supported", "Needs proof"]);
    expect(a).toEqual({ headline: "We found no banned or flagged ingredients. 2 of its 3 claims have public support.", detail: "We hold safety data on 10 of its 13 ingredients." });
  });
  it("keeps the source of a red finding", () => {
    const a = line("block.marine", "Ethylhexyl Methoxycinnamate (octinoxate) is a UV filter linked to harm to marine life, including coral reefs. Found in the ingredient list read from garnier.in on 4 Nov 2026.");
    expect(a).toEqual({ headline: "Contains octinoxate, a UV filter linked to harm to coral reefs and marine life.", detail: "Found in the ingredient list read from garnier.in on 4 Nov 2026." });
  });
  it("shows a reason it does not know exactly as it is", () => {
    expect(line("some.new_rule", "A sentence nobody has seen.").headline).toBe("A sentence nobody has seen.");
  });
});

describe("indianSkin", () => {
  it("keeps skin and weather, and drops price and advertising rules", () => {
    expect(indianSkin("Its gel texture suits India's humid climate. Priced at Rs.499, it is competitive. The claims raise ASCI concerns.")).toBe("Its gel texture suits India's humid climate.");
  });
  it("puts the lab scale plainly", () => {
    expect(indianSkin("It suits Fitzpatrick III-V skin types prone to dark marks.")).toBe("It suits medium to deep skin tones prone to dark marks.");
  });
  it("is null when nothing is about skin or weather", () => expect(indianSkin("Priced at Rs.499 on Nykaa. A popular brand.")).toBeNull());
});

const tile = (slug: string, category: string, name: string, marker: "green" | "yellow" | "red", actives: string[] = []): Tile =>
  ({ slug, productName: name, brand: "B", image: "", productType: "leave-on", category, concern: category, keyActives: actives.map((a) => ({ name: a })), pill: { key: "k", marker } }) as unknown as Tile;

describe("alternativesFor", () => {
  const micellar = tile("m", "Micellar Water", "Oil-Infused Micellar Water", "red");
  const wash = tile("w", "Face Wash", "Gentle Face Wash", "green");
  it("never offers a face wash for a micellar water", () => expect(alternativesFor("m", "red", [micellar, wash])).toEqual([]));
  it("keeps children's and adults' products apart", () => {
    expect(alternativesFor("s", "yellow", [tile("s", "Sunscreen", "Daily Sunscreen", "yellow"), tile("b", "Sunscreen", "Baby Sun Lotion", "green"), tile("g", "Sunscreen", "Gel Sunscreen", "green")]).map((a) => a.slug)).toEqual(["g"]);
  });
  it("offers only a higher rating, and nothing for a green product", () => {
    const s = [tile("a", "Sunscreen", "One", "yellow"), tile("b", "Sunscreen", "Two", "yellow"), tile("c", "Sunscreen", "Three", "red")];
    expect(alternativesFor("a", "yellow", s)).toEqual([]);
    expect(alternativesFor("c", "red", s)).toHaveLength(2);
    expect(alternativesFor("a", "green", s)).toEqual([]);
  });
  it("does not read a mist into a brand name", () => expect(jobOf(tile("c", "Face Moisturizer", "Chemist at Play Moisturizer", "yellow"))).toContain("/ face /"));
});

describe("the inaccuracy report link", () => {
  const read = (href: string) => reportedProduct(new URL(href, "https://x.test").searchParams);
  it("carries the product to the form", () => expect(read(reportHref("dot-key-cica", "Dot & Key Cica"))).toEqual({ name: "Dot & Key Cica", page: "https://thecleansheet.in/analysis/dot-key-cica" }));
  it("ignores an address that is not one of our pages", () => expect(read("/contact?topic=inaccuracy&product=X&page=https://evil.example")).toBeNull());
});
