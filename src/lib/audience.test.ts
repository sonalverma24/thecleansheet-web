import { describe, expect, it } from "vitest";
import { MENUS } from "@/components/layout/nav-menus";
import { SIDES, currentItem, sideOf, type Side } from "./audience";

describe("the two sides of the site", () => {
  it("puts each page on its side, and shared pages on neither", () => {
    for (const p of ["/", "/products", "/product/x", "/brands", "/ingredients/niacinamide", "/education", "/blog/x", "/shelf-score"]) expect(sideOf(p), p).toBe("consumer");
    for (const p of ["/for-brands", "/for-brands/readiness", "/directory/packaging/x"]) expect(sideOf(p), p).toBe("brand");
    for (const p of ["/standard", "/standard/register", "/about", "/privacy-policy"]) expect(sideOf(p), p).toBeNull();
  });

  it("keeps every menu to its own side", () => {
    for (const side of Object.keys(MENUS) as Side[]) {
      expect(sideOf(SIDES[side].home)).toBe(side);
      for (const item of MENUS[side]) expect([side, null], item.label).toContain(sideOf(item.href.split("#")[0]));
    }
  });

  it("marks one menu item as the current page", () => {
    const at = (path: string, side: Side) => currentItem(path, MENUS[side])?.label;
    expect(at("/for-brands", "brand")).toBe("Certification");
    expect(at("/for-brands/readiness", "brand")).toBe("Readiness score");
    expect(at("/standard/register", "brand")).toBe("Standards register");
    expect(at("/standard/claims", "brand")).toBe("Standard");
    expect(at("/products", "consumer")).toBe("Products");
    expect(at("/compare", "consumer")).toBe("Compare");
    expect(at("/ingredients/niacinamide", "consumer")).toBe("Ingredients");
    expect(at("/shelf-score", "consumer")).toBe("Shelf Score");
    expect(at("/", "consumer")).toBeUndefined();
  });
});
