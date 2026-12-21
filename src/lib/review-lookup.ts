import type { CatalogueRow } from "./analysed-catalogue";

// Preserve order, decimals, strengths, shades, PA plus signs and variant words.
// Never use a similarity percentage to decide which formula a shopper gets.
function normalise(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/['’]/g, "")
    .replace(/&/g, " and ").replace(/(?<!\d)[\-‐‑–—]|[.\-‐‑–—](?!\d)/g, " ")
    .replace(/\bmoisturiser\b/g, "moisturizer").replace(/\bcolour\b/g, "color")
    .replace(/(\d)\s+(ml|g|mg|kg|oz|%)/g, "$1$2")
    .replace(/\s+/g, " ").trim();
}

function withoutBrand(name: string, brand: string): string | null {
  // Allow Re'equil / Re Equil without collapsing spaces inside the product name.
  let prefix = "";
  const words = name.split(" ");
  for (let i = 0; i < words.length; i++) {
    prefix += words[i];
    if (prefix === brand) return words.slice(i + 1).join(" ");
    if (!brand.startsWith(prefix)) break;
  }
  return null;
}

function productLink(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    // Skip collections, searches and ad redirects. Keep variant, skuId, shade and unknown parameters.
    if (!/\/(?:products|product|p|dp)\/[^/]+\/?$/.test(u.pathname)) return null;
    for (const key of Array.from(u.searchParams.keys())) {
      if (/^(utm_.*|gclid|fbclid|srsltid|_pos|_sid|_ss)$/i.test(key)) u.searchParams.delete(key);
    }
    u.searchParams.sort();
    return u.href;
  } catch { return null; }
}

export function savedMatch(query: string, rows: readonly CatalogueRow[]): CatalogueRow | null {
  const url = /^https?:\/\//i.test(query);
  const key = url ? productLink(query) : normalise(query);
  if (!key) return null;
  let found: CatalogueRow | null = null;
  for (const row of rows) {
    if (url) {
      if (!row.pageUrl || productLink(row.pageUrl) !== key) continue;
    } else {
      const brand = normalise(row.brand).replace(/ /g, "");
      if (!brand) continue;
      const typed = withoutBrand(key, brand);
      if (!typed) continue;
      const name = normalise(row.name);
      const product = withoutBrand(name, brand) ?? name;
      if (!product) continue;
      const size = normalise(row.quantity ?? "");
      if (typed !== product && (!/^\d+(?:\.\d+)?(?:ml|g|mg|kg|oz)$/.test(size) || typed !== product + " " + size)) continue;
    }
    if (found && found.slug !== row.slug) return null;
    found = row;
  }
  return found;
}
