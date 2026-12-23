import type { ProductScorecard } from "@/data/brands/types";
import type { PillsPageModel } from "@/lib/pills-page";
import { ratingKeyOf } from "@/components/scorecards/pill-palette";
import { absoluteUrl } from "@/lib/seo";

function section(lines: string[], title: string, values: (string | undefined | null)[]) {
  const text = values.filter((s): s is string => typeof s === "string" && s.trim().length > 0);
  if (text.length) lines.push("## " + title, ...text, "");
}

/** Serialize only public page-model fields, never the stored JSON or admin metadata. */
export function formatAnalysisText(product: ProductScorecard, url: string, model: PillsPageModel | null, legacyRating?: string): string {
  const lines = [
    "# " + product.productName,
    "Brand: " + product.brand,
    "URL: " + url,
    "Analysed: " + product.analyzedAt,
    "Category: " + (product.category || product.productType),
    "",
    "Independent editorial analysis of available evidence. Not a product certification or a clinical safety assurance.",
    "",
  ];
  if (model) {
    const rating = ratingKeyOf(model.pill.marker);
    section(lines, "The Clean Sheet rating", [rating.name + ": " + rating.title, rating.meaning, model.pill.watch]);
  } else if (legacyRating) {
    section(lines, "The Clean Sheet rating", [legacyRating]);
  }
  section(lines, "Overview", [product.summary]);
  section(lines, "Claims checked", [
    model?.claimCheck.oneLiner,
    ...(product.claimsCheck ?? []).map((c) =>
      "- " + c.claim + ": " + c.decision + " (" + c.evidenceStatus + "). " + c.note + (c.sourceUrl ? " Source: " + c.sourceUrl : "")),
    "A claim lacking public evidence is not necessarily false.",
  ]);
  section(lines, "Ingredient findings", [
    product.inciCompleteness?.status ? "Ingredient list status: " + product.inciCompleteness.status : "",
    ...(product.inciCompleteness?.flags ?? []),
    ...product.ingredients.map((i) => "- " + i.name + ": " + i.note),
    ...(product.unconfirmedIngredients ?? []).map((i) => "- Unconfirmed ingredient: " + i.name + ". " + i.detail),
    model?.otherLists,
  ]);
  section(lines, "Key actives", product.keyActives.map((i) => "- " + i.name + ": " + i.function));
  section(lines, "Regulatory findings", [
    model?.regulatoryCheck.oneLiner,
    ...(model?.regulatoryCheck.panel?.authorities ?? []).map((a) => "- " + a.label + ": " + a.result + ". " + a.detail),
    ...(product.regulatoryFlags ?? []).map((f) => "- " + f.claim + ": " + f.note),
    ...Object.entries(product.globalScreen ?? {}).map(([authority, finding]) => "- " + authority + ": " + finding),
  ]);
  if (model) {
    section(lines, "Assessment details", (model.details ?? []).flatMap((d) => [
      d.title + ": " + d.rating.word + ". " + d.oneLiner, ...d.body,
    ]));
    section(lines, "Who it suits", model.fit.suits);
    section(lines, "Who should be careful", model.fit.careful);
    section(lines, "In India", [model.fit.india]);
    section(lines, "Evidence gaps", model.gaps);
    section(lines, "Questions", model.faq.map((f) => f.q + "\n" + f.a));
  } else {
    section(lines, "In India", [product.indiaContext]);
    section(lines, "Evidence gaps", product.missingProof ?? []);
    section(lines, "The Clean Sheet note", [product.cleanSheetNote]);
  }
  lines.push("Methodology: " + absoluteUrl("/standard"), "Read and cite the canonical analysis: " + url, "");
  return lines.join("\n");
}

/** The one-off public editorial page is authored as static HTML; use that
 * text rather than accidentally publishing the replaced machine verdict.
 */
export function editorialHtmlToText(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(?:h[1-6]|p|li|tr|div|section|summary)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|#39|#x27|#160);/gi, (m) => ({
      "&nbsp;": " ", "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&#39;": "'", "&#x27;": "'", "&#160;": " ",
    } as Record<string, string>)[m.toLowerCase()] ?? m)
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}
