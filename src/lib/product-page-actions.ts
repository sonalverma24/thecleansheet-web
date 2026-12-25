/* What a reader did on a product page, in the same words for the current page and the revamped one, so the two can be compared.
   Pure: ProductPageTracking.tsx reads the page and sends the event. */

/** The page's sections that open or are jumped to, by their id on either page. */
const SECTIONS: Record<string, string> = {
  "claim-check": "open_claims", ingredients: "open_ingredients", "regulatory-check": "open_rules", details: "open_five_checks", gaps: "open_gaps", faq: "open_question",
};

/** What opening a section is called. `ids` are the ids of the opened row and everything around it, nearest first. Null when it is not one we count. */
export function openedAction(ids: readonly string[]): string | null {
  for (const id of ids) {
    if (/^question-\d+$/.test(id)) return "open_question";
    if (Object.hasOwn(SECTIONS, id)) return SECTIONS[id];
  }
  return null;
}

/** What following a link is called. `href` is the link as written on the page. Only these kinds are counted. */
export function linkAction(href: string): string | null {
  if (/^https?:\/\//i.test(href)) return "shop_or_source";
  if (href.startsWith("/compare")) return "compare";
  if (href.startsWith("/contact")) return "report";
  if (href.startsWith("/analysis/")) return "another_product";
  if (href.startsWith("/ingredients/")) return "ingredient_page";
  if (href.startsWith("/products")) return "browse";
  return null;
}
