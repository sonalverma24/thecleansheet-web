import { describe, expect, it } from "vitest";
import { bestAmazonMatch, bestNykaaMatch, formConflict } from "@/lib/product-image";

const LOTION = "Palmer's Cocoa Butter Formula Moisturizing Lotion With Vitamin E";
const img = (alt: string, id: string) => `![${alt}](https://m.media-amazon.com/images/I/${id}.jpg)`;

describe("photo matching never takes the same line's other format", () => {
  it("rejects the body oil for the lotion (the 2026-12-03 Palmer's case) and takes the lotion when it is listed", () => {
    const oilOnly = img("Palmer's Cocoa Butter Formula Moisturizing Body Oil with Vitamin E", "OIL");
    expect(bestAmazonMatch(oilOnly, LOTION, "Palmer's")).toBeNull();
    const both = `${oilOnly}\n${img("Palmer's Cocoa Butter Formula Moisturizing Lotion with Vitamin E, 400ml", "LOTION")}`;
    expect(bestAmazonMatch(both, LOTION, "Palmer's")).toBe("https://m.media-amazon.com/images/I/LOTION.jpg");
  });

  it("applies to Nykaa results too", () => {
    const md = "![Cetaphil Gentle Skin Cleanser](https://images-static.nykaa.com/a/cleanser.jpg)";
    expect(bestNykaaMatch(md, "Cetaphil Moisturising Cream", "Cetaphil")).toBeNull();
  });

  it("is not a conflict when the candidate only leaves a form out, or adds one the name also has", () => {
    expect(formConflict("Plum Gel Cream", "Plum Gel")).toBe(false);
    expect(formConflict("Neutrogena Hydro Boost Gel Cream", "Neutrogena Hydro Boost Water Gel Cream")).toBe(false);
    expect(formConflict("Some Serum", "Some brand product")).toBe(false);
  });

  it("does not read 'oil-free' or 'oil control' as the product being an oil", () => {
    expect(formConflict("Plum 2% Niacinamide Oil-Free Gel Moisturizer", "Plum Niacinamide Gel")).toBe(false);
    expect(formConflict("Brand Oil Control Face Wash", "Brand Face Wash")).toBe(false);
    expect(formConflict("Brand Face Wash", "Brand Oil Control Face Wash")).toBe(false);
  });

  it("flags a different format", () => {
    expect(formConflict("Cetaphil Moisturising Cream", "Cetaphil Moisturising Lotion")).toBe(true);
    expect(formConflict("Minimalist Vitamin C Serum", "Minimalist Vitamin C Face Wash")).toBe(true);
  });
});
