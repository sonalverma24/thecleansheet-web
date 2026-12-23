import { describe, expect, it } from "vitest";
import type { ProductScorecard } from "@/data/brands/types";
import { compareChoices } from "./compare-choices";

const tile = (slug: string, category: string) => ({ slug, brand: "B", brandSlug: "b", productName: slug, category, concern: category, productType: "leave-on", image: "", score: 70 }) as unknown as ProductScorecard;

describe("what the compare page offers", () => {
  it("groups by type, most products first, and drops a type with nothing to compare with", () => {
    const got = compareChoices([tile("sun a", "Sunscreen"), tile("wash a", "Shampoo"), tile("sun b", "Sunscreen"), tile("wash b", "Shampoo"), tile("sun c", "Sunscreen"), tile("sun a", "Sunscreen"), tile("toner a", "Toner"), tile("thing", "")]);
    expect(got.map((g) => [g.type, g.items.map((i) => i.slug)])).toEqual([["Sunscreens", ["sun a", "sun b", "sun c"]], ["Shampoos", ["wash a", "wash b"]]]);
  });

  it("puts products we could not rate after the rated ones", () => {
    const pill = (marker: "green" | null) => ({ pill: { marker } }) as unknown as ProductScorecard;
    const got = compareChoices([{ ...tile("a", "Sunscreen"), ...pill(null) }, { ...tile("b", "Sunscreen"), ...pill("green") }, { ...tile("c", "Sunscreen"), ...pill("green") }]);
    expect(got[0].items.map((i) => i.slug)).toEqual(["b", "c", "a"]);
  });
});
