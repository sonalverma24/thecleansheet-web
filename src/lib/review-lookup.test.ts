import { describe, expect, it } from "vitest";
import { savedMatch } from "./review-lookup";
import { resultNamesNoProduct } from "./specific-product";

const row = { brand: "Re'equil", name: "Re'equil Oil Free Moisturizer", slug: "oil-free", rubricRev: "r7",
  quantity: "50g", pageUrl: "https://shop.example/products/oil-free?variant=50&utm_source=a" };

describe("saved analysis lookup", () => {
  it("recognises the specific branded product", () => {
    expect(resultNamesNoProduct(row.name, row.brand)).toBeNull();
    expect(savedMatch("RE EQUIL Oil-Free Moisturiser 50 g", [row])).toBe(row);
    expect(savedMatch("Re’equil Oil Free Moisturizer", [row])).toBe(row);
    expect(savedMatch("Reequil Oil Free Moisturizer", [{ ...row, name: "Oil Free Moisturizer" }])?.slug).toBe(row.slug);
  });
  it.each(["Oil Free Moisturizer", "Other Oil Free Moisturizer", "Reequil Oil Free Moisturizer 100g",
    "Reequil Oil Free Moisturizer Tinted", "Reequil", "Reequil Oil Free"])("does not guess for %s", q => {
    expect(savedMatch(q, [row])).toBeNull();
  });
  it.each([["SPF 50 PA+++", "SPF 50 PA++++"], ["Serum 0.5%", "Serum 5%"], ["Serum 2%", "Serum 10%"],
    ["Tint 02", "Tint 03"]])("preserves %s", (name, other) => {
    expect(savedMatch("Reequil " + other, [{ ...row, name }])).toBeNull();
  });
  it("does not pick the first pack when multiple sizes match", () => {
    const packs = [row, { ...row, slug: "large", quantity: "100 g" }];
    expect(savedMatch(row.name, packs)).toBeNull();
    expect(savedMatch(row.name + " 100g", packs)?.slug).toBe("large");
  });
  it("ignores marketing parameters but requires the same page and variant", () => {
    const url = "https://shop.example/products/oil-free";
    expect(savedMatch(url + "?fbclid=b&variant=50", [row])).toBe(row);
    expect(savedMatch(url + "?variant=100", [row])).toBeNull();
    expect(savedMatch(url, [row])).toBeNull();
    const search = "https://shop.example/search?q=oil";
    expect(savedMatch(search, [{ ...row, pageUrl: search }])).toBeNull();
  });
});
