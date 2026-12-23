/* The two sides of the site: for consumers and for brands. A page's address says which side it is on,
   so the header, footer and WhatsApp button never depend on a hidden setting. A few pages serve both
   (the standard, about, the legal pages): there, the visitor keeps the side they came from. */

export type Side = "consumer" | "brand";

export const SIDES: Record<Side, { label: string; home: string }> = {
  consumer: { label: "For consumers", home: "/" },
  brand: { label: "For brands", home: "/for-brands" },
};

const BRAND = ["/for-brands", "/directory", "/certification", "/services", "/pitch"];
const SHARED = ["/standard", "/verify", "/about", "/contact", "/account", "/auth", "/privacy-policy", "/terms-of-use", "/refund-policy", "/delivery-policy", "/disclaimer"];

const under = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/** Which side a page belongs to; null when it serves both. */
export function sideOf(path: string): Side | null {
  if (under(path, BRAND)) return "brand";
  return under(path, SHARED) ? null : "consumer";
}

/** The menu item for the page being read: the longest address that contains it, and the first of several to the same page. */
export function currentItem<T extends { href: string }>(path: string, items: T[]): T | null {
  const page = (i: T) => i.href.split("#")[0];
  const match = items.filter((i) => page(i) !== "/" && under(path, [page(i)]));
  return match.sort((a, b) => page(b).length - page(a).length)[0] ?? null;
}
