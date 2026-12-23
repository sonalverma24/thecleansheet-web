import { beforeEach, describe, expect, it, vi } from "vitest";
import { RECENT_MAX, newSince, parseRecent, readRecent, readSince, rememberProduct, startVisit } from "./recent-products";

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const p = (slug: string) => ({ slug, name: slug, brand: "B", image: null });

beforeEach(() => { vi.stubGlobal("window", { localStorage: store(), sessionStorage: store() }); });

describe("recently opened analyses", () => {
  it("lists the newest first, once each, up to the limit", () => {
    ["a", "b", "c", "d", "e", "b"].forEach((s) => rememberProduct(p(s)));
    const slugs = parseRecent(readRecent()).map((q) => q.slug);
    expect(slugs).toEqual(["b", "e", "d", "c"]);
    expect(slugs).toHaveLength(RECENT_MAX);
  });
  it("drops anything that could not be ours", () => {
    expect(parseRecent("not json")).toEqual([]);
    expect(parseRecent('{"slug":"a"}')).toEqual([]);
    expect(parseRecent(JSON.stringify([null, { slug: "../x", name: "x" }, { slug: "ok" }]))).toEqual([]);
    expect(parseRecent(JSON.stringify([{ ...p("a"), image: "//evil.example/x.png" }, { ...p("b"), image: "/api/tile/b?v=1" }])).map((q) => q.image)).toEqual([null, "/api/tile/b?v=1"]);
  });
  it("survives blocked storage", () => {
    vi.stubGlobal("window", { get localStorage() { throw new Error("blocked"); }, get sessionStorage() { throw new Error("blocked"); } });
    expect(() => { rememberProduct(p("a")); startVisit(); }).not.toThrow();
    expect(readRecent()).toBe("");
  });
});

describe("what is new since the last visit", () => {
  it("says nothing on a first visit, then counts from the visit before", () => {
    startVisit(1000);
    expect(newSince([500, 1500], readSince(), 5000)).toBe(0);
    vi.stubGlobal("window", { localStorage: window.localStorage, sessionStorage: store() }); // a new tab, later
    startVisit(3000);
    startVisit(4000); // moving around in the same tab does not reset it
    expect(newSince([500, 1500, 2000, 9000], readSince(), 5000)).toBe(2);
  });
});
