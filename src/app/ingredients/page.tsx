import type { Metadata } from "next";
import { SHARE_IMAGES } from "@/lib/seo";
import IngredientDirectory from "./IngredientDirectory";
import { toDetail, toRow } from "@/lib/ingredient-directory-rows";
import { getDirectoryIngredients, isPlaceholderIngredient } from "@/lib/ingredient-directory";
import { toSlug } from "@/lib/ingredient-utils";
import { CrawlableIndex, type IndexGroup } from "@/components/seo/CrawlableIndex";

// The directory merges the curated core with ingredients discovered from every
// scanned product, so it must render server-side against the live table.
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  // Quote the real directory size (core + discovered), never a fixed marketing figure.
  const n = (await getDirectoryIngredients()).length.toLocaleString("en-IN");
  return {
    // Search Console, Nov 2026: 5,960 impressions at position 6.7 but a 0.4% CTR. The visible queries are pasted ingredient lists
    // and "are these ingredients safe"; the old title ("Cosmetic Ingredient Directory") did not answer that question.
    title: "Skincare Ingredient Checker: Are These Ingredients Safe?",
    description: `Check any of ${n} cosmetic ingredients: is it safe, what it does, and its status in India, the EU, US and Korea, with allergen, CMR and endocrine flags. Free and independent.`,
    keywords: [
      "cosmetic ingredient list", "INCI ingredient safety", "parabens in skincare India",
      "is niacinamide safe", "fragrance allergy ingredients", "CMR cosmetic ingredients",
      "EU cosmetics regulation India", "ingredient checker", "skin-safe ingredients",
    ],
    alternates: { canonical: "https://thecleansheet.in/ingredients" },
    openGraph: {
      title: "Skincare Ingredient Checker | The Clean Sheet™",
      description: `Check safety, regulatory status, and allergen flags across ${n} cosmetic ingredients.`,
      url: "https://thecleansheet.in/ingredients",
      type: "website",
      images: SHARE_IMAGES,
    },
  };
}

const datasetJsonLd = {
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "The Clean Sheet Cosmetic Ingredient Directory",
  description:
    "A comprehensive database of cosmetic ingredients with safety ratings (TCS Concern Level), regulatory status across India, EU, US, and Korea, allergen flags, CMR classifications, and concentration limits.",
  url: "https://thecleansheet.in/ingredients",
  creator: {
    "@type": "Organization",
    name: "The Clean Sheet",
    url: "https://thecleansheet.in",
  },
  license: "https://thecleansheet.in/terms-of-use",
  keywords: [
    "cosmetic ingredients", "INCI names", "ingredient safety", "regulatory compliance",
    "India cosmetics", "EU cosmetics regulation", "allergen flags", "CMR ingredients",
  ],
  spatialCoverage: ["India", "EU", "US", "Korea"],
  variableMeasured: [
    "Concern Level", "EU Status", "India Status", "US FDA Status",
    "Allergen Flag", "CMR Flag", "Endocrine Flag", "Max Concentration",
  ],
};

export default async function IngredientsPage() {
  const ingredients = await getDirectoryIngredients();

  // Crawlable A-Z index: the directory below paginates in JS (60 per page), so its
  // server HTML links to only a fraction of the profiles. Lists every profile that
  // is indexable (curated core + discovered profiles that have been enriched), the
  // same set the ingredients sitemap lists. Stub profiles are noindex, so they are
  // left out until enrichment fills them in.
  const byLetter = new Map<string, Map<string, string>>();
  for (const ing of ingredients) {
    if (isPlaceholderIngredient(ing)) continue;
    const slug = toSlug(ing.INCI_Name);
    if (!slug) continue;
    const first = ing.INCI_Name.trim()[0]?.toUpperCase() ?? "#";
    const letter = /[A-Z]/.test(first) ? first : "0-9";
    const bucket = byLetter.get(letter) ?? new Map<string, string>();
    if (!bucket.has(slug)) bucket.set(slug, ing.INCI_Name);
    byLetter.set(letter, bucket);
  }
  const azGroups: IndexGroup[] = [...byLetter.entries()]
    .sort(([a], [b]) => (a === "0-9" ? -1 : b === "0-9" ? 1 : a.localeCompare(b)))
    .map(([label, bucket]) => ({
      label,
      links: [...bucket].sort((a, b) => a[1].localeCompare(b[1])).map(([slug, name]) => ({ href: `/ingredients/${slug}`, text: name })),
    }));

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetJsonLd) }}
      />

      {/* Page header, in the same style as /products and /brands */}
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-8 md:pt-12 pb-5 md:pb-7">
        <p className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179] uppercase">Ingredient directory</p>
        <h1 className="mt-3 font-display font-light text-[clamp(38px,4.6vw,60px)] leading-[1.05] tracking-[-0.02em] text-[#282828]">
          What&apos;s in <span className="text-[#248179]">your skincare?</span>
        </h1>
        <p className="mt-4 text-[16px] md:text-[17px] leading-[1.6] text-[#4a4a4a] max-w-[620px]">
          {ingredients.length.toLocaleString("en-IN")} ingredients, with what each one does, our concern level, and its status in
          India, the EU, the US and Korea. Search a name from the back of the pack, then open it for the full profile.
        </p>
      </div>

      {/* One compact row per ingredient; the detail panel fetches the full record on open (src/lib/ingredient-directory-rows.ts). */}
      <IngredientDirectory ingredients={ingredients.map((i) => toRow(toDetail(i)))} />

      <CrawlableIndex
        id="ingredient-index"
        heading="Every ingredient profile, A to Z"
        intro="Open any ingredient for its full safety profile, regulatory status and the analysed products that contain it."
        groups={azGroups}
        collapsible
      />
    </div>
  );
}
