import ForBrandsPage from "./ForBrandsPage";
import { getBrandDirectory } from "@/lib/brand-directory";

/* /for-brands · metadata lives in layout.tsx. The analysed-product and brand counts
   are read live, the same way /brands reads them; if they cannot be read, the page
   leaves those two figures out rather than showing a stale number. */
export const revalidate = 43200; // 12 hours: saves and admin edits refresh pages straight away

async function analysedCounts() {
  try {
    const brands = await getBrandDirectory();
    const products = brands.reduce((n, b) => n + b.counts.green + b.counts.yellow + b.counts.red + b.counts.unrated, 0);
    return products ? { products, brands: brands.length } : null;
  } catch {
    return null;
  }
}

export default async function Page() {
  return <ForBrandsPage counts={await analysedCounts()} />;
}
