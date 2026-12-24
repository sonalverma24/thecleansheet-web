import { describe, expect, it } from "vitest";
import { TABS, hasTabBar, isRootScreen, nextTrail, parentOf, placeName, resumeTrail, sectionsOf, tabOf } from "./app-shell";

describe("which tab a page belongs to", () => {
  it.each([
    ["/", "home"], ["/products", "products"], ["/analysis/x", "products"], ["/brands/x", "products"], ["/compare", "compare"],
    ["/education", "learn"], ["/blog/x", "learn"], ["/ingredients/x", "learn"], ["/standard/claims", "learn"],
    ["/account", "you"], ["/shelf-score", "you"], ["/privacy-policy", "you"], ["/no-such-page", null],
  ])("shoppers: %s", (path, tab) => expect(tabOf(path, "consumer")).toBe(tab));

  it.each([
    ["/for-brands", "certification"], ["/for-brands/readiness", "readiness"], ["/standard/register", "standard"],
    ["/directory/packaging/x", "directory"], ["/contact", "you"],
  ])("brands: %s", (path, tab) => expect(tabOf(path, "brand")).toBe(tab));

  it("a prefix is a whole word of the address", () => expect(tabOf("/compared", "consumer")).toBeNull());
});

describe("Back", () => {
  it("is on opened pages, not on a tab's own screen or its switches", () => {
    for (const side of ["consumer", "brand"] as const) for (const t of TABS[side]) expect(isRootScreen(t.href, side)).toBe(true);
    expect(isRootScreen("/ingredients", "consumer")).toBe(true);
    expect(isRootScreen("/ingredients/niacinamide", "consumer")).toBe(false);
  });

  it("goes up to the list a page belongs to when it was opened directly", () => {
    expect(parentOf("/analysis/x", "consumer").href).toBe("/products");
    expect(parentOf("/brands/x", "consumer").href).toBe("/brands");
    expect(parentOf("/ingredients/x", "consumer").href).toBe("/ingredients");
    expect(parentOf("/standard/claims", "consumer").href).toBe("/standard");
    expect(parentOf("/about", "brand").href).toBe("/account");
    expect(parentOf("/no-such-page", "consumer").href).toBe("/");
  });

  it("is named after where it goes, or just Back", () => {
    expect(placeName("/", "consumer")).toBe("Home");
    expect(placeName("/blog", "consumer")).toBe("Reads");
    expect(placeName("/education", "consumer")).toBe("Education");
    expect(placeName("/analysis/x", "consumer")).toBe("Back");
  });

  it("remembers the pages opened, and forgets one when you go back from it", () => {
    const a = ["/"];
    expect(nextTrail(a, "/", false)).toBe(a);
    const b = nextTrail(nextTrail(a, "/products", false), "/analysis/x", false);
    expect(b).toEqual(["/", "/products", "/analysis/x"]);
    expect(nextTrail(b, "/products", true)).toEqual(["/", "/products"]);
    expect(nextTrail(b, "/", true)).toEqual(["/"]);
  });
  it("opening a page again from a link is a step on, so Back names the page just left", () => {
    const again = nextTrail(["/products", "/analysis/x", "/brands/x"], "/analysis/x", false);
    expect(again.at(-2)).toBe("/brands/x");
  });
});

describe("Back after a full page load", () => {
  const kept = ["/", "/ingredients"];
  it("a plain link inside the site adds to the way back", () =>
    expect(resumeTrail(kept, "/ingredients/x", { type: "navigate", from: "/ingredients" })).toEqual([...kept, "/ingredients/x"]));
  it("a reload changes nothing", () => expect(resumeTrail(kept, "/ingredients", { type: "reload", from: null })).toEqual(kept));
  it("the browser's own back drops the page left", () =>
    expect(resumeTrail(kept, "/", { type: "back_forward", from: null })).toEqual(["/"]));
  it("starts afresh from another site, a typed address, or anything unreadable", () => {
    expect(resumeTrail(kept, "/products", { type: "navigate", from: null })).toBeNull();
    expect(resumeTrail(kept, "/products", { type: "navigate", from: "/about" })).toBeNull();
    expect(resumeTrail(kept, "/products", { type: "reload", from: null })).toBeNull();
    for (const bad of [null, [], {}, [1]]) expect(resumeTrail(bad, "/", { type: "reload", from: null })).toBeNull();
  });
});

it("switches show on the listed screens only", () => {
  expect(sectionsOf("/brands", "consumer").map((s) => s.label)).toEqual(["Products", "Brands"]);
  expect(sectionsOf("/brands/x", "consumer")).toEqual([]);
  expect(sectionsOf("/standard/register", "brand")).toHaveLength(3);
});

it("the admin area and print pages have no tab bar", () => {
  expect(["/admin", "/admin/copy", "/learn/guides/oily-skin/print"].some(hasTabBar)).toBe(false);
  expect(["/", "/administer"].every(hasTabBar)).toBe(true);
});
