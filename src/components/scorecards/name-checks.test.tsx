import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { deriveVerdict } from "@/lib/product-review-engine";
import { rv } from "@/lib/analyser-x/test-helpers";
import { makeInciEvidence } from "@/lib/review-verifier";
import { pillsFor } from "@/lib/pills-for-review";
import { PillsPage } from "@/components/scorecards/PillsPage";
import type { ProductReview } from "@/lib/product-review-types";

vi.mock("./HeroActions", () => ({ HeroActions: ({ productId }: { productId: string }) => <div data-hero-actions={productId} /> }));

/* The ingredients card, from the TCS Product Intelligence v2 skill's ingredient rules (owner, 2026-12-03): a questionable name is shown as printed with a
   "Name check" beside it, and a different formula listed elsewhere is said in the card. Neither changes the page's colour or its checks. */

const LIST = ["Aqua", "Argania Spinsosa (Argan) Oil", "Glycerin", "Sodium Beznoate", "Phenoxyethanol"];
const QUOTE = LIST.join(", ");
const brandPage = (alternatives?: { source: string; origin: "decoder"; count: number }[]) =>
  makeInciEvidence("https://brand.example/products/test", QUOTE, "2026-12-01T00:00:00.000Z", "Test Gel", false, { trust: 4, origin: "brand-page", ...(alternatives ? { alternatives } : {}) });
const reviewWith = (ev: ReturnType<typeof brandPage>): ProductReview => rv({ productName: "Test Gel", category: "Moisturizer", inciIngredients: LIST }, ev);
const render = (review: ProductReview) => {
  const built = pillsFor(review, deriveVerdict(review));
  return { built, html: renderToStaticMarkup(<PillsPage product={built.product} brand={built.brand} model={built.model} />) };
};
const card = (html: string) => html.slice(html.indexOf('data-list="ingredients"'), html.indexOf("</ul>", html.indexOf('data-list="ingredients"')));

describe("the ingredients card's name checks", () => {
  it("shows each questionable name exactly as printed, with its check beside it", () => {
    const { html } = render(reviewWith(brandPage()));
    const list = card(html);
    expect(list).toContain("Argania Spinsosa (Argan) Oil");
    expect(list).toContain("Sodium Beznoate");
    expect(list.match(/data-name-check="spelling"/g)).toHaveLength(2);
    expect(list).toContain("Name check");
    expect(list).toContain("Possibly a misspelling of Sodium Benzoate.");
  });

  it("keeps the list exactly as declared and ties each check to its row", () => {
    const { built } = render(reviewWith(brandPage()));
    expect(built.model.ingredientNameChecks.map((c) => c.index)).toEqual([1, 3]);
    expect(built.product.ingredients.map((i) => i.name)).toEqual(LIST);
  });
});

describe("the ingredients card's note on a different formula", () => {
  it("says so in the card when another source lists a different formula, naming the list used and why", () => {
    const { html } = render(reviewWith(brandPage([{ source: "https://inkeedecoder.com/products/test-gel", origin: "decoder", count: 21 }])));
    expect(html).toContain('data-note="other-lists"');
    expect(html).toContain("INKEE Decoder (21 ingredients) lists a different version of this formula. We used the brand&#x27;s own list, which comes first when there is one.");
  });

  it("says nothing when the sources agreed", () => {
    expect(render(reviewWith(brandPage())).html).not.toContain('data-note="other-lists"');
  });
});
