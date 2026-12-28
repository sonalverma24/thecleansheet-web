import { describe, expect, it, vi } from "vitest";
import { decideReview } from "@/lib/analyser-x";
import { BASE, NOW, rv } from "@/lib/analyser-x/test-helpers";
import { joinReads, joinSplitNames, mayFinishEntryBefore, printedAs, readSplitAnswer, splitCandidates } from "@/lib/inci-split-names";
import { splitNameProof } from "@/lib/split-name-proof";

/* 2026-12-28: INKEE Decoder lists Pilgrim's rice moisturizer with "Oryza Sativa (Rice) Water" and "Extract" as two ingredients; the brand's page prints one. */
const RICE = "Oryza Sativa (Rice) Water";
const LIST = ["Aqua (Water)", "Niacinamide", RICE, "Extract", "Laminaria Digitata Extract"];
const cell = (x: string) => `<tr><td>${x}</td><td>Natural</td></tr>`;
const BRAND = { source: "https://discoverpilgrim.com/products/x", html: `<table>${cell("Niacinamide")}${cell(`${RICE} Extract`)}</table>` };
const INKEE = { source: "https://inkeedecoder.com/products/x", html: `<a>${RICE}</a>, <a>Extract</a>, <a>Laminaria Digitata Extract</a>` };
const says = (verdict: string) => vi.fn(async () => JSON.stringify({ answers: [{ pair: 1, verdict }] }));

describe("which entries may be the end of the one before", () => {
  it("finds a lone ending, and a plant part after a Latin name", () => {
    expect(splitCandidates(LIST)).toEqual([{ index: 3, left: RICE, right: "Extract" }]);
    expect(splitCandidates(["Rosa Canina", "Fruit Oil"])).toHaveLength(1);
  });
  it("leaves water, plural or vague entries and finished names alone", () => {
    for (const l of [["Glycerin", "Water"], ["Rosa Canina", "Extracts"], ["Rosa Canina", "Natural Extract"], ["Aloe Extract", "Extract"], ["Vitamin C", "Fruit Extract"], ["Extract"]]) expect(splitCandidates(l)).toEqual([]);
  });
});

describe("how a page prints the pair", () => {
  it("a whole cell is joined, two entries are split", () => {
    expect(printedAs(BRAND.html, RICE, "Extract")).toBe("joined");
    expect(printedAs(INKEE.html, RICE, "Extract")).toBe("split");
    expect(printedAs(`<li>${RICE}</li><li>Extract</li>`, RICE, "Extract")).toBe("split");
    expect(printedAs(`Aqua, ${RICE}&nbsp;<b>Extract</b>, Glycerin`, RICE, "Extract")).toBe("joined");
  });
  it("a common name in brackets that the source left out is allowed, another word is not", () => {
    expect(printedAs("Turmeric Oil, Cocos nucifera (Coconut) Milk Extract, Purified Aqua", "Cocos Nucifera Milk", "Extract")).toBe("joined");
    expect(printedAs("Turmeric Oil, Cocos nucifera Seed Milk Extract, Purified Aqua", "Cocos Nucifera Milk", "Extract")).toBeNull();
  });
  it("part of a longer name or a sentence is no proof", () => {
    expect(printedAs(`<td>${RICE} Extract Ferment</td>`, RICE, "Extract")).toBeNull();
    expect(printedAs(`<p>We love ${RICE} Extract, truly</p>`, RICE, "Extract")).toBeNull();
  });
});

describe("joining", () => {
  it("joins when the model says one name and the brand's page prints it whole", async () => {
    const r = await joinSplitNames(LIST, says("same"), async () => [BRAND]);
    expect(r.ingredients).toEqual(["Aqua (Water)", "Niacinamide", `${RICE} Extract`, "Laminaria Digitata Extract"]);
    expect(r.joined).toEqual([{ name: `${RICE} Extract`, parts: [RICE, "Extract"], source: BRAND.source }]);
  });
  it.each([
    ["the model says separate", says("separate"), [BRAND]],
    ["the model is unsure", says("unsure"), [BRAND]],
    ["the model fails", vi.fn(async () => { throw new Error("503"); }), [BRAND]],
    ["the answer is not JSON", vi.fn(async () => "yes, join them"), [BRAND]],
    ["no page proves it", says("same"), []],
    ["another page prints it split", says("same"), [BRAND, INKEE]],
  ])("keeps the list as printed when %s", async (_why, ask, pages) => {
    expect(await joinSplitNames(LIST, ask, async () => pages)).toEqual({ ingredients: LIST, joined: [] });
  });
  it("asks nothing for a list with no leftover, and reads no page unless the model says one name", async () => {
    const ask = says("same"), pages = vi.fn(async () => [BRAND]);
    await joinSplitNames(["Aqua", "Glycerin"], ask, pages);
    expect(ask).not.toHaveBeenCalled();
    await joinSplitNames(LIST, says("separate"), pages);
    expect(pages).not.toHaveBeenCalled();
  });
  it("a name the model writes itself is never used", () => {
    expect(readSplitAnswer('{"answers":[{"pair":1,"verdict":"same","name":"Retinol"},{"pair":9,"verdict":"same"}]}', splitCandidates(LIST))).toEqual([{ index: 3, left: RICE, right: "Extract" }]);
  });
  it("the notes follow the list, whether the model had joined the row or not", () => {
    const row = (name: string) => ({ name, role: "Active", note: name, flag: "ok" as const });
    const joined = [{ name: `${RICE} Extract`, parts: [RICE, "Extract"] as [string, string], source: "x" }];
    expect(joinReads([row("Aqua"), row(`${RICE}, Extract`)], joined).map((r) => r.name)).toEqual(["Aqua", `${RICE} Extract`]);
    expect(joinReads([row(RICE), row("Extract"), row("Perfume")], joined).map((r) => r.name)).toEqual([`${RICE} Extract`, "Perfume"]);
  });
});

describe("pages that count as proof", () => {
  const html = (title: string) => `<html><head><title>${title}</title></head><body></body></html>`;
  const name = "Korean Rice Water Hydra Glow Moisturizer";
  it("takes the brand's page for this product, not another product's, nor Decoder's", async () => {
    const read = vi.fn(async (u: string) => html(u.includes("serum") ? "Vitamin C Serum" : name));
    const urls = ["https://discoverpilgrim.com/products/serum", "https://discoverpilgrim.com/products/rice", "https://inkeedecoder.com/products/rice", "https://example.com/rice"];
    expect((await splitNameProof(urls, "Pilgrim", name, read)).map((p) => p.source)).toEqual(["https://discoverpilgrim.com/products/rice"]);
    expect(read).toHaveBeenCalledTimes(2);
  });
});

describe("what the page says without proof", () => {
  const caution = (inci: string[]) => decideReview(rv({ inciIngredients: inci }), NOW).decision.reasons.find((r) => r.ruleId === "caution.catch_all");
  it("after a plant name: a possible split, never a missing disclosure", () => {
    const r = caution([...BASE, "Cocos Nucifera Milk", "Extract"]);
    expect(r?.text).toBe("The list shows “Extract” on its own after “Cocos Nucifera Milk”, so the source may have split one name in two.");
    expect(r?.evidence?.tag).toBe("Possibly a split name");
  });
  it("a vague entry still counts as undisclosed, and leads over a possible split", () => {
    expect(caution([...BASE, "Butylene Glycol", "Extract"])?.text).toContain("unnamed entry (Extract)");
    expect(caution([...BASE, "Cocos Nucifera Milk", "Extract", "Soap Base"])?.text).toContain("unnamed entry (Soap Base)");
    expect(mayFinishEntryBefore(["Cocos Nucifera Milk", "Extract", "Glycerin", "Extract"], "Extract")).toBeNull();
  });
});
