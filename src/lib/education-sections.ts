import { CLAIMS, STANDARDS_REGISTER } from "@/data/standard";
import { ALL_INGREDIENTS } from "@/lib/ingredient-utils";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { SKIN_TYPE_GUIDES } from "@/lib/skin-guide-downloads";

/* The five Education library sections, in the order the owner set for /education:
   latest reads, ingredients, standards register, guides, claims library. Each count
   is read from the data the section's own page shows. `id` is the section's anchor
   on /education; `href` is its full page. */

export type EducationSectionId = "ingredients" | "claims" | "register" | "guides" | "reads";

export type EducationSection = { id: EducationSectionId; label: string; href: string; count: number; unit: string };

/** `ingredientCount` is the live directory size (curated core + ingredients discovered
    from scanned products); it falls back to the curated core alone. */
export function educationSections(ingredientCount: number = ALL_INGREDIENTS.length): EducationSection[] {
  return [
    { id: "reads", label: "Latest reads", href: "/blog", count: BLOG_POSTS.length, unit: "articles" },
    { id: "ingredients", label: "Ingredients", href: "/ingredients", count: ingredientCount, unit: "ingredients" },
    { id: "register", label: "Standards register", href: "/standard/register", count: STANDARDS_REGISTER.length, unit: "standards" },
    { id: "guides", label: "Downloadable guides", href: "/learn#skin-type-guides", count: SKIN_TYPE_GUIDES.length, unit: "skin-type guides" },
    { id: "claims", label: "Claims library", href: "/standard/claims", count: CLAIMS.length, unit: "claims" },
  ];
}
