import { describe, expect, it } from "vitest";
import { collapseDoubledPrefix } from "./slug-repair";

describe("collapseDoubledPrefix", () => {
  it("drops a repeated one-word brand", () => {
    expect(collapseDoubledPrefix("simple-simple-kind-to-skin-refreshing-facial-wash")).toBe("simple-kind-to-skin-refreshing-facial-wash");
  });
  it("drops a repeated multi-word brand", () => {
    expect(collapseDoubledPrefix("beauty-of-joseon-beauty-of-joseon-aqua-fresh-sunscreen")).toBe("beauty-of-joseon-aqua-fresh-sunscreen");
    expect(collapseDoubledPrefix("dr-sheths-dr-sheths-mineral-spf-50")).toBe("dr-sheths-mineral-spf-50");
  });
  it("leaves other slugs alone", () => {
    expect(collapseDoubledPrefix("pilgrim-korean-rice-water-hydra-glow-moisturizer")).toBeNull();
    expect(collapseDoubledPrefix("ponds-ponds")).toBeNull();
  });
});
