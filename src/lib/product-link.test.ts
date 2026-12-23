import { describe, expect, it } from "vitest";
import { isProductLink } from "./product-link";

describe("isProductLink", () => {
  it.each([
    "https://www.nykaa.com/x/p/123", "http://example.com", "www.amazon.in/dp/B0ABC", "beminimalist.co/products/vitamin-b5-10-moisturizer", "  https://a.in/b  ",
  ])("%s is a link", (t) => expect(isProductLink(t)).toBe(true));

  it.each(["", "niacinamide 10%", "Dr.Jart+", "St.Ives", "SPF 50 PA++++", "aha/bha", "AHA 30% + BHA 2%", "see https://a.in/b please"])(
    "%s is a name, and searches the list", (t) => expect(isProductLink(t)).toBe(false));
});
