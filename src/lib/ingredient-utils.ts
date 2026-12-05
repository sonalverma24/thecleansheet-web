import ingredientsData from "@/data/ingredients.json";

export type Ingredient = {
  INCI_Name: string;
  CAS_Number: string;
  EC_Number: string;
  Chemical_Name: string;
  Function: string;
  Category_Code: string;
  Category_Name: string;
  Ingredient_Origin: string;
  Concern_Level_TCS: string;
  EU_Status: string;
  EU_Annex: string;
  India_Status: string;
  US_FDA_Status: string;
  Korea_Status: string;
  Australia_TGA_Status?: string;
  Canada_NHPID_Status?: string;
  Vegan: string;
  Natural_ISO16128: string;
  SVHC_Flag: string;
  CMR_Flag: string;
  IARC_Group?: string;
  Allergen_Flag: string;
  Endocrine_Flag: string;
  Max_Concentration_EU: string;
  Max_Concentration_India: string;
  Max_Concentration_US?: string;
  Max_Concentration_Korea?: string;
  Format_Restriction: string;
  Baby_Restriction: string;
  Pregnancy_Restriction?: string;
  IFRA_Restriction?: string;
  Common_Products: string;
  Key_Safety_Notes: string;
  TCS_Evaluator_Flag: string;
  Data_Confidence?: string;
  Verification_Notes?: string;
  Source_Reference: string;
  Last_Updated: string;
  /** Discovered rows only: the profile text the automated ingredient search wrote (no source cited). */
  Description?: string;
  Why_Used?: string;
  Regulatory_Note?: string;
  /** "automated" when the profile came from the model search, not the curated, sourced dataset. */
  Profile_Origin?: "automated";
};

export const ALL_INGREDIENTS: Ingredient[] = ingredientsData as Ingredient[];

export function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

export function getIngredientBySlug(slug: string): Ingredient | undefined {
  return ALL_INGREDIENTS.find((i) => toSlug(i.INCI_Name) === slug);
}

export function getAllIngredientSlugs(): string[] {
  return ALL_INGREDIENTS.map((i) => toSlug(i.INCI_Name));
}

/* Set of every slug that resolves to a real ingredient page. Used to decide
   whether an ingredient name in a product INCI list should link out (avoids
   linking to 404s for ingredients not in the directory). Built once. */
const INGREDIENT_SLUG_SET: Set<string> = new Set(getAllIngredientSlugs());

export function hasIngredientPage(slug: string): boolean {
  return INGREDIENT_SLUG_SET.has(slug);
}

export function concernColor(level: string): { badge: string; dot: string; label: string } {
  switch (level?.toLowerCase()) {
    case "low":
      return { badge: "bg-green-100 text-green-800 border-green-200", dot: "bg-green-500", label: "Low Concern" };
    case "medium":
      return { badge: "bg-amber-100 text-amber-800 border-amber-200", dot: "bg-amber-500", label: "Medium Concern" };
    case "high":
      return { badge: "bg-red-100 text-red-800 border-red-200", dot: "bg-red-500", label: "High Concern" };
  }
  // Free-text levels ("Low-Medium", "Low to Medium", "Low (highly refined)") keep their stored words as the label
  // and take the colour of the level they name; a level that names both low and high stays grey.
  const s = (level ?? "").trim().toLowerCase();
  const tone = /^high/.test(s) ? "high" : /medium/.test(s) ? "medium" : /^low/.test(s) && !/\bhigh\b/.test(s) ? "low" : null;
  if (tone === "high") return { badge: "bg-red-100 text-red-800 border-red-200", dot: "bg-red-500", label: level };
  if (tone === "medium") return { badge: "bg-amber-100 text-amber-800 border-amber-200", dot: "bg-amber-500", label: level };
  if (tone === "low") return { badge: "bg-green-100 text-green-800 border-green-200", dot: "bg-green-500", label: level };
  return { badge: "bg-ink-100 text-ink-700 border-ink-200", dot: "bg-ink-400", label: level || "Unknown" };
}

export function statusBadge(status: string): string {
  const s = status?.toLowerCase();
  if (s === "permitted" || s === "approved") return "bg-green-100 text-green-800";
  if (s === "banned" || s === "prohibited" || s === "restricted") return "bg-red-100 text-red-800";
  if (s === "restricted" || s?.includes("limit")) return "bg-amber-100 text-amber-800";
  return "bg-ink-100 text-ink-700";
}
