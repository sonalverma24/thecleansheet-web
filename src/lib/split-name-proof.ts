/* Pages that may prove a split ingredient name is one name (src/lib/inci-split-names.ts): the brand's own pages for this product, and Nykaa's.
   A page counts only when its title names the product, the same check a page must pass before its list is used. Decoder pages are left out: a split usually comes from one. */

import { isBrandIngredientUrl, titleNamesBrand } from "@/lib/brand-inci";
import type { ProofPage } from "@/lib/inci-split-names";
import { extractPageMeta, fetchRawHtml } from "@/lib/inci-from-page";
import { isNykaaProductUrl } from "@/lib/nykaa-inci";
import { pageTitleNamesProduct } from "@/lib/product-identity";

const MAX_PAGES = 4;

export async function splitNameProof(urls: readonly string[], brand: string, productName: string, read: (url: string) => Promise<string | null> = fetchRawHtml): Promise<ProofPage[]> {
  const own = (u: string) => { try { return isBrandIngredientUrl(u, brand); } catch { return false; } };
  const nykaa = (u: string) => { try { return isNykaaProductUrl(u); } catch { return false; } };
  const unique = [...new Set(urls)];
  const wanted = [...unique.filter(own), ...unique.filter((u) => !own(u) && nykaa(u))].slice(0, MAX_PAGES);
  const pages = await Promise.all(wanted.map(async (source): Promise<ProofPage | null> => {
    const html = await read(source).catch(() => null);
    if (!html) return null;
    const names = extractPageMeta(html).titles.some((t) => pageTitleNamesProduct(t, brand, productName) && (own(source) || titleNamesBrand(t, brand)));
    return names ? { source, html } : null;
  }));
  return pages.filter((p): p is ProofPage => p !== null);
}
