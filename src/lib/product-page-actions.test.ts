import { describe, expect, it } from "vitest";
import { linkAction, openedAction } from "./product-page-actions";

describe("what a reader did on a product page", () => {
  it("names a section the same way on both pages", () => {
    expect(openedAction(["claim-check", "why"])).toBe("open_claims");
    expect(openedAction(["question-2", "fit"])).toBe("open_question");
    expect(openedAction(["faq"])).toBe("open_question");
  });
  it("counts a row inside a section as that section, and ignores the rest", () => {
    expect(openedAction(["ing-3", "ingredients"])).toBe("open_ingredients");
    expect(openedAction(["constructor"])).toBeNull();
    expect(openedAction([])).toBeNull();
  });
  it("tells links apart without keeping the address", () => {
    expect(linkAction("https://www.nykaa.com/x")).toBe("shop_or_source");
    expect(linkAction("/compare?items=a,b")).toBe("compare");
    expect(linkAction("/contact?topic=inaccuracy")).toBe("report");
    expect(linkAction("/analysis/x")).toBe("another_product");
    expect(linkAction("#gaps")).toBeNull();
  });
});
