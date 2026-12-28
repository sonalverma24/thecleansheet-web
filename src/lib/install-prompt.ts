/* When to offer the site as a phone app, and how this phone can add it.
   Plain functions with no browser in them, so every rule is tested (install-prompt.test.ts). */

/** "More than one product": the offer waits for the second different product. */
export const PRODUCTS_BEFORE_OFFER = 2;
/** Closed once, it stays away this long. */
export const QUIET_DAYS = 30;

const DAY = 86_400_000;

/** Browsers inside other apps (Instagram, Facebook and so on). They cannot add a site to the Home Screen. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|Pinterest|LinkedInApp|Twitter|GSA\/|; wv\)/i;

export const isAndroid = (ua: string) => /Android/i.test(ua);

/** "button": the browser gave us its own install dialog. "steps": an iPhone, where only the person can do it, from the Share menu.
    null: this phone or browser cannot add the site, or already has it (Android then gives no dialog). */
export function installWay(ua: string, hasDialog: boolean): "button" | "steps" | null {
  if (IN_APP.test(ua)) return null;
  if (isAndroid(ua)) return hasDialog ? "button" : null;
  return /iPhone|iPod/.test(ua) ? "steps" : null;
}

/** `closedAt`: the stored time the offer was last closed; anything unreadable counts as never. */
export function shouldOffer({ path, products, closedAt, standalone, now }: {
  path: string; products: number; closedAt: string; standalone: boolean; now: number;
}): boolean {
  if (standalone || !path.startsWith("/analysis/") || products < PRODUCTS_BEFORE_OFFER) return false;
  const closed = Number(closedAt);
  return !(closed > 0 && now - closed < QUIET_DAYS * DAY);
}
