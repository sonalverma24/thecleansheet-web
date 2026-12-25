import { afterEach, describe, expect, it, vi } from "vitest";
import { closeCutBrackets, extendFromBlocks, extractInciWithQuote, fetchInciFromProductPage } from "@/lib/inci-from-page";
import { isSameProduct } from "@/lib/product-identity";

/* SkinInspired's product page prints the list once under every pack size. Read as one text, the copies ran together (41 entries for 21) and "Pentavitin (Saccharide
   Isomerate, ...)" was cut at its commas, so the duplicate check found two formulas in one product and it was saved twice (2026-12-24). */
const LIST = "Aqua, Zinc Oxide, Titanium Dioxide, Aloe Barbadensis Leaf Extract, C12-15 Alkyl Benzoate, Caprylyl Methicone, Dimethicone Crosspolymer, Pentavitin (Saccharide Isomerate, Aqua, Citric Acid, Sodium Citrate), Camellia Sinensis Leaf Extract, Cyclopentasiloxane, PEG12 Dimethicone, Caprylic/Capric Triglyceride, Chlorophyll, Bisabolol, Centella Asiatica Extract, Glycyrrhiza Glabra Root Extract, Tocopherol, Phenoxyethanol";
const block = (list: string) => `<div class="accordion__content"><div><p>${list}<br /> <br /> </p></div></div>`;
const page = (...lists: string[]) => `<html><head><title>Green Sunscreen - SkinInspired</title></head><body>${lists.map(block).join("\n")}<h2>How to use</h2></body></html>`;
const DECODER = ["Aqua", "Zinc Oxide", "Titanium Dioxide", "Aloe Barbadensis Leaf Extract", "C12-15 Alkyl Benzoate", "Caprylyl Methicone", "Dimethicone Crosspolymer", "Pentavitin (Saccharide Isomerate, Aqua, Citric Acid, Sodium Citrate)", "Camellia Sinensis Leaf Extract", "Cyclopentasiloxane", "PEG-12 Dimethicone", "Caprylic/Capric Triglyceride", "Chlorophyll", "Bisabolol", "Centella Asiatica Extract", "Glycyrrhiza Glabra Root Extract", "Tocopherol", "Phenoxyethanol"];

const read = async (html: string) => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(html, { status: 200, headers: { "content-type": "text/html" } })));
  return fetchInciFromProductPage("https://skininspired.in/products/the-green-mineral-sunscreen-spf50-50ml");
};
afterEach(() => vi.unstubAllGlobals());

describe("a list printed once per pack size", () => {
  it.each([1, 2, 3])("printed %i time(s) is read once", async (n) => {
    const got = await read(page(...Array(n).fill(LIST)));
    expect(got?.ingredients).toHaveLength(21);
    expect(got?.ingredients.at(-1)).toBe("Phenoxyethanol");
    expect(got?.quote).toBe(LIST);
  });

  it("two different lists are never taken for one", () => {
    const other = LIST.replace("Chlorophyll", "Retinol");
    const html = page(LIST, other);
    const visible = extractInciWithQuote(`${LIST} ${other}`);
    expect(extendFromBlocks(visible, html)).toEqual(visible);
  });

  it("is the same product as the one saved from INKEE Decoder", async () => {
    const a = { productName: "The Green Mineral Sunscreen SPF 50+ PA++++", brand: "SkinInspired" };
    const b = { productName: "SkinInspired The Green Sunscreen - 100% Mineral Sunscreen SPF 50+ Pa++++ (50ml)", brand: "SkinInspired", inci: DECODER };
    const inci = (await read(page(LIST, LIST)))!.ingredients;
    expect(isSameProduct({ ...a, inci }, b)).toBe(true);
    expect(isSameProduct({ ...a, inci: inci.map((x) => (/Zinc Oxide|Titanium/.test(x) ? `${x} Coated Avobenzone` : x)) }, b)).toBe(false);
  });
});

describe("a blend cut at the commas in its brackets", () => {
  it("is closed, with every part kept as its own entry", () => {
    expect(closeCutBrackets(["Pentavitin (Saccharide Isomerate", "Aqua", "Sodium Citrate)", "Glycerin"])).toEqual(["Pentavitin (Saccharide Isomerate)", "Aqua", "Sodium Citrate", "Glycerin"]);
    expect(closeCutBrackets(["Iron Oxides (CI 77491", "CI 77499)"])).toEqual(["Iron Oxides (CI 77491)", "CI 77499"]);
  });

  it.each([[["Water (Aqua)", "Glycerin"]], [["Parfum (Limonene", "Linalool", "Glycerin"]], [["(Aqua", "Glycerin)"]], [["Glycerin)", "Aqua"]]])("%j is left as printed", (list) => {
    expect(closeCutBrackets(list)).toEqual(list);
  });
});
