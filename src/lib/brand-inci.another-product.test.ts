/* A page of another product of the brand is not "a different version of this formula" (findBrandInci, sameProduct; 2026-12-09). The search "minimalist salicylic
   acid" resolved to Be Minimalist's serum on INKEE Decoder; its Nykaa search found the brand's cleanser, whose longer list then won, so the page showed the serum's
   name and picture over the cleanser's list, claims and price. */
import { describe, expect, it, vi } from "vitest";
import { findBrandInci } from "./brand-inci";

vi.mock("./scrape", async (orig) => ({ ...(await orig<typeof import("./scrape")>()), fetchPageMarkdown: vi.fn().mockResolvedValue(null) }));

const decoderUrl = "https://incidecoder.com/products/minimalist-salicylic-acid";
const nykaaCleanser = "https://www.nykaa.com/minimalist-2-salicylic-acid-lha-cleanser/p/1";
const SERUM = ["Aqua", "Salicylic Acid", "Oligopeptide-10", "Methylpropanediol", "Butylene Glycol", "Ethoxydiglycol", "Dimethyl Isosorbide", "Glycerin", "Pentylene Glycol", "Sodium Hyaluronate", "Hydroxyethylcellulose", "Xanthan Gum", "Phenoxyethanol", "Lactic Acid", "Ethylhexylglycerin"];
const CLEANSER = ["Aqua", "Glycerin", "Cocamidopropyl Betaine", "Propanediol", "Sodium Lauroyl Methyl Isethionate", "Xylitylglucoside", "Anhydroxylitol", "Xylitol", "Salicylic Acid", "Betaine", "Avena Sativa Kernel Extract", "Pentylene Glycol", "Capryloyl Salicylic Acid", "Panthenol", "Allantoin", "Zinc PCA", "Sodium PCA", "Coco-Glucoside", "Phenoxyethanol", "Ethylhexylglycerin", "Lactic Acid", "Citric Acid"];

const page = (source: string, ingredients: string[], title: string, origin: "decoder" | "nykaa") =>
  ({ source, ingredients, quote: ingredients.join(", "), pageTitles: [title], trust: 3 as const, origin });
const anchor = page(decoderUrl, SERUM, "minimalist Salicylic Acid", "decoder");
const cleanser = page(nykaaCleanser, CLEANSER, "Minimalist 2% Salicylic Acid + LHA Face Cleanser", "nykaa");
const deps = (nykaa = cleanser) => ({ search: async () => [], read: vi.fn().mockResolvedValue(null), searchNykaa: async () => [nykaaCleanser], readNykaa: vi.fn().mockResolvedValue(nykaa) });

describe("a page of another product of the brand", () => {
  it("does not win on length, and is not recorded as another version (Be Minimalist)", async () => {
    const r = await findBrandInci("minimalist salicylic acid", "Minimalist", undefined, deps(), [anchor]);
    expect(r).toMatchObject({ source: decoderUrl });
    expect(r?.alternatives).toBeUndefined();
  });

  it("is still the answer when the search names its form", async () => {
    const r = await findBrandInci("Minimalist Salicylic Acid LHA Cleanser", "Minimalist", undefined, deps());
    expect(r).toMatchObject({ source: nykaaCleanser });
  });

  it("a page that names a form the search does not, with the same formula as the anchor, is the same product written fuller", async () => {
    const serumOnNykaa = page(nykaaCleanser, [...SERUM, "Sodium Hydroxide"], "Minimalist 2% Salicylic Acid Face Serum", "nykaa");
    const r = await findBrandInci("minimalist salicylic acid", "Minimalist", undefined, deps(serumOnNykaa), [anchor]);
    expect(r).toMatchObject({ source: nykaaCleanser });
  });

  it("with no page that fits, nothing is left out (the old rule: the longest list wins)", async () => {
    const r = await findBrandInci("minimalist salicylic acid", "Minimalist", undefined, deps());
    expect(r).toMatchObject({ source: nykaaCleanser });
  });
});
