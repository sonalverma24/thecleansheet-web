import { CLAIMS, STANDARDS_REGISTER } from "@/data/standard";
import { ALL_INGREDIENTS } from "@/lib/ingredient-utils";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { SKIN_TYPE_GUIDES } from "@/lib/skin-guide-downloads";

/* The five Education library sections. Each count is read from the data the
   section's own page shows, and the list is sorted with the section that holds
   the most first, so the order follows the content as it grows instead of being
   fixed by hand. `id` is the section's anchor on /education; `href` is its full page. */

export type EducationSectionId = "ingredients" | "claims" | "register" | "guides" | "reads";

export type EducationSection = { id: EducationSectionId; label: string; href: string; count: number; unit: string };

/** `ingredientCount` is the live directory size (curated core + ingredients discovered
    from scanned products); it falls back to the curated core alone. */
export function educationSections(ingredientCount: number = ALL_INGREDIENTS.length): EducationSection[] {
  const sections: EducationSection[] = [
    { id: "ingredients", label: "Ingredients", href: "/ingredients", count: ingredientCount, unit: "ingredients" },
    { id: "claims", label: "Claims library", href: "/standard/claims", count: CLAIMS.length, unit: "claims" },
    { id: "register", label: "Standards register", href: "/standard/register", count: STANDARDS_REGISTER.length, unit: "standards" },
    { id: "guides", label: "Downloadable guides", href: "/learn#skin-type-guides", count: SKIN_TYPE_GUIDES.length, unit: "skin-type guides" },
    { id: "reads", label: "Latest reads", href: "/blog", count: BLOG_POSTS.length, unit: "articles" },
  ];
  return sections.sort((a, b) => b.count - a.count);
}
