import { describe, expect, it } from "vitest";
import { entryMatchesBrand, isSameProduct, sanitizeInciList, titleIdentifiesProduct } from "@/lib/product-identity";
import { incidecoderProductSlug } from "@/lib/inci-fetch";

const B = "Conscious Chemist";
const full = ["Aqua", "Zinc Oxide", "Glycerin", "Niacinamide", "Squalane", "Bisabolol", "Allantoin", "Phenoxyethanol", "Carnauba Wax", "Resveratrol"];

describe("isSameProduct", () => {
  it("ignores word order, PA rating and a repeated brand", () => {
    const a = { productName: "100% Mineral Sunscreen SPF 50 PA++++ Ultra Light Fluid", brand: B };
    const b = { productName: "100% Mineral Sunscreen Ultra Light Fluid SPF 50 PA++++", brand: B };
    const c = { productName: "Conscious Chemist 100% Mineral Sunscreen SPF 50 PA++++ Ultra Light Fluid", brand: B };
    expect(isSameProduct(a, b)).toBe(true);
    expect(isSameProduct(a, c)).toBe(true);
  });
  it("treats a shorter name as the same product only when the formula matches", () => {
    const short = { productName: "100% Mineral Sunscreen SPF 50 PA++++", brand: B, inci: full };
    const long = { productName: "100% Mineral Sunscreen SPF 50 PA++++ Ultra Light Fluid", brand: B, inci: full };
    expect(isSameProduct(short, long)).toBe(true);
    expect(isSameProduct(short, { ...long, inci: ["Aqua", "Iron Oxides", "Mica", "Dimethicone"] })).toBe(false);
    expect(isSameProduct({ ...short, inci: undefined }, long)).toBe(false);
  });
  it("keeps different SPF or brand apart", () => {
    expect(isSameProduct({ productName: "Sunscreen SPF 30", brand: B }, { productName: "Sunscreen SPF 50", brand: B })).toBe(false);
    expect(isSameProduct({ productName: "Sunscreen SPF 50", brand: B }, { productName: "Sunscreen SPF 50", brand: "Other" })).toBe(false);
  });
});

describe("titleIdentifiesProduct", () => {
  const C = "Cetaphil";
  it("accepts a storefront title that carries the product's own name", () => {
    expect(titleIdentifiesProduct("Cetaphil Gentle Skin Cleanser For Normal, Dry Skin Hydrates 125ml", C, "Cetaphil Gentle Skin Cleanser")).toBe(true);
    expect(titleIdentifiesProduct("Buy Gentle Skin Cleansers Online", C, "Gentle Skin Cleanser")).toBe(true);
  });
  it("rejects a sibling product of the same brand", () => {
    expect(titleIdentifiesProduct("Cetaphil Gentle Skin Cleanser For Normal, Dry Skin 125ml", C, "Cetaphil Facial Cleanser")).toBe(false);
  });
  it("rejects a search page, a missing title and an empty product name", () => {
    expect(titleIdentifiesProduct("Buy Cosmetics Products & Beauty Products Online in India at Best Price | Nykaa", C, "Cetaphil Facial Cleanser")).toBe(false);
    expect(titleIdentifiesProduct(null, C, "Cetaphil Facial Cleanser")).toBe(false);
    expect(titleIdentifiesProduct("Cetaphil", C, "Cetaphil")).toBe(false);
  });
});

describe("sanitizeInciList", () => {
  it("passes a clean list through", () => {
    const r = sanitizeInciList(full);
    expect(r.ok).toBe(true);
    expect(r.issues).toEqual([]);
  });
  it("splits and-joined items", () => {
    const r = sanitizeInciList(["Aqua", "Zinc Oxide and Coco-Caprylate/Caprate", "Glycerin", "Niacinamide"]);
    expect(r.list).toContain("Coco-Caprylate/Caprate");
    expect(r.list).toContain("Zinc Oxide");
    expect(r.issues.length).toBe(1);
  });
  it("rejects marketing sentences", () => {
    const r = sanitizeInciList(["Aqua", "Lightweight formula that absorbs instantly without any white cast on skin", "Free from parabens and sulphates and alcohol and fragrance"]);
    expect(r.ok).toBe(false);
  });
});

describe("entryMatchesBrand", () => {
  const boostLab = {
    productName: "Boost Lab About Skin Advisor Blog Faq Best Seller 2d-hyaluronic Hydro Boost Serum",
    slug: "boost-lab-about-skin-advisor-blog-faq-best-seller-2d-hyaluronic-hydro-boost-serum",
  };

  it("rejects another brand's entry (the Minimalist SPF 50 / Boost Lab serum mix-up)", () => {
    expect(entryMatchesBrand(boostLab, "Be Minimalist")).toBe(false);
    expect(entryMatchesBrand(boostLab, "Minimalist")).toBe(false);
    expect(entryMatchesBrand(boostLab, "Boost Lab")).toBe(true);
  });

  it("matches across rebrands and punctuation", () => {
    const mini = { productName: "Be Minimalist Multi-vitamin SPF 50", slug: "be-minimalist-multi-vitamin-spf-50" };
    expect(entryMatchesBrand(mini, "Minimalist")).toBe(true);
    expect(entryMatchesBrand({ productName: "Dr Sheth's Copper Peptide", slug: "dr-sheth-s-copper-peptide" }, "Dr Sheth's")).toBe(true);
    expect(entryMatchesBrand({ productName: "Dot & Key Watermelon Cooling Sunscreen", slug: "dot-key-watermelon-cooling-sunscreen" }, "Dot & Key")).toBe(true);
    expect(entryMatchesBrand({ productName: "Palmer's Cocoa Butter Formula", slug: "palmers-cocoa-butter-formula" }, "Palmer's")).toBe(true);
  });

  it("trusts the brand the database page names when the title omits it", () => {
    const entry = { productName: "UV Doux Mineral Sunscreen", slug: "uv-doux-mineral-sunscreen", pageBrand: "Brinton" };
    expect(entryMatchesBrand(entry, "Brinton")).toBe(true);
    expect(entryMatchesBrand({ ...entry, pageBrand: null }, "Brinton")).toBe(false);
    expect(entryMatchesBrand({ ...boostLab, pageBrand: "Boost Lab" }, "Be Minimalist")).toBe(false);
  });
});

describe("incidecoderProductSlug", () => {
  it("accepts the old and the renamed domain", () => {
    expect(incidecoderProductSlug("https://incidecoder.com/products/cerave-serum")).toBe("cerave-serum");
    expect(incidecoderProductSlug("https://inkeedecoder.com/products/cerave-serum")).toBe("cerave-serum");
    expect(incidecoderProductSlug("https://example.com/products/cerave-serum")).toBe(null);
  });
});
