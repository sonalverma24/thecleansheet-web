import { describe, expect, it } from "vitest";
import { SKIN_GUIDES } from "@/lib/skin-guides";
import { LITTLE_LABELS } from "@/lib/paid-guides";
import { SHELF_AREAS, SHELF_SCORED, SKIN, parseShelfAnswers, scoreShelf, shelfQuestions, shelfTierFor, type ShelfAnswers } from "./shelf-score";

const fill = (value: string, over: ShelfAnswers = {}): ShelfAnswers => ({ ...Object.fromEntries(SHELF_SCORED.map((q) => [q.id, value])), who: "me", skin: "oily", ...over });

describe("scoreShelf", () => {
  it("runs from 0 to 100", () => {
    expect(scoreShelf(fill("1"))).toMatchObject({ overall: 0, tier: "trusting", strongest: null });
    expect(scoreShelf(fill("5"))).toMatchObject({ overall: 100, tier: "proof-first", strongest: null, habit: null });
  });
  it("weighs the four areas equally", () => {
    for (const area of SHELF_AREAS) {
      const over = Object.fromEntries(SHELF_SCORED.filter((q) => q.area === area.id).map((q) => [q.id, "5"]));
      expect(scoreShelf(fill("1", over))).toMatchObject({ overall: 25, strongest: area.name });
    }
  });
  it("changes tier at 45 and 75", () => {
    expect([0, 44, 45, 74, 75, 100].map(shelfTierFor)).toEqual(["trusting", "trusting", "curious", "curious", "proof-first", "proof-first"]);
  });
  it("names the weakest habit in the weakest area", () => {
    expect(scoreShelf(fill("5", { patch: "2", ingredients: "4" })).habit?.title).toContain("Patch test");
  });
  it("offers a skin guide to adults and the paid baby guide only to parents", () => {
    const links = (over: ShelfAnswers) => scoreShelf(fill("2", over)).extras.map((x) => x.href);
    expect(links({ who: "me", skin: "dry" })).toEqual(["/learn/guides/dry-skin"]);
    expect(links({ who: "both", skin: "unsure" })).toEqual(["/learn#skin-type-guides", LITTLE_LABELS.href]);
    expect(links({ who: "child" })).toEqual([LITTLE_LABELS.href]);
  });
  it("links to guides that exist, at the price charged", () => {
    const slugs = SKIN_GUIDES.map((g) => `/learn/guides/${g.slug}`);
    for (const { value } of SKIN.options.filter((o) => o.value !== "unsure")) expect(slugs).toContain(scoreShelf(fill("2", { skin: value })).extras[0].href);
    expect(scoreShelf(fill("2", { who: "child" })).extras[0].note).toContain(`₹${LITTLE_LABELS.amount / 100}`);
  });
});

it("gives every question four answers worth 1, 2, 4 and 5", () => {
  for (const q of SHELF_SCORED) expect(q.options.map((o) => o.points).sort()).toEqual([1, 2, 4, 5]);
});

it("asks for skin type, and requires it, only when they shop for themselves", () => {
  expect(shelfQuestions({ who: "me" })).toHaveLength(12);
  expect(shelfQuestions({ who: "child" })).toHaveLength(11);
  const child = fill("4", { who: "child" });
  delete child.skin;
  expect(parseShelfAnswers(child)).toEqual(child);
  expect(parseShelfAnswers({ ...child, who: "me" })).toBeNull();
  expect(parseShelfAnswers({ ...child, skin: "oily" })).not.toHaveProperty("skin");
  for (const bad of [null, "x", {}, fill("3")]) expect(parseShelfAnswers(bad)).toBeNull();
});
