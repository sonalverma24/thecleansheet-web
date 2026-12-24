/* What the phone shell needs to know about an address: which tab it belongs to, whether it is a
   tab's own screen or one opened from it, and what to call the place Back returns to.
   Plain functions with no browser in them, so every rule here is tested (app-shell.test.ts). */

import type { Side } from "./audience";

export type TabId = "home" | "products" | "compare" | "learn" | "certification" | "readiness" | "standard" | "directory" | "you";
export type Tab = { id: TabId; label: string; href: string };
export type Place = { label: string; href: string };

const YOU: Tab = { id: "you", label: "You", href: "/account" };

export const TABS: Record<Side, Tab[]> = {
  consumer: [
    { id: "home", label: "Home", href: "/" },
    { id: "products", label: "Products", href: "/products" },
    { id: "compare", label: "Compare", href: "/compare" },
    { id: "learn", label: "Learn", href: "/education" },
    YOU,
  ],
  brand: [
    { id: "certification", label: "Certification", href: "/for-brands" },
    { id: "readiness", label: "Readiness", href: "/for-brands/readiness" },
    { id: "standard", label: "Standard", href: "/standard" },
    { id: "directory", label: "Directory", href: "/directory" },
    YOU,
  ],
};

/** The screens a tab holds side by side. They show as a row of switches at the top of each one. */
const SECTIONS: Record<Side, Partial<Record<TabId, Place[]>>> = {
  consumer: {
    products: [
      { label: "Products", href: "/products" },
      { label: "Brands", href: "/brands" },
    ],
    learn: [
      { label: "Education", href: "/education" },
      { label: "Reads", href: "/blog" },
      { label: "Ingredients", href: "/ingredients" },
      { label: "Standard", href: "/standard" },
    ],
  },
  brand: {
    standard: [
      { label: "The Standard", href: "/standard" },
      { label: "Claims library", href: "/standard/claims" },
      { label: "Register", href: "/standard/register" },
    ],
  },
};

const PREFIXES: Record<Side, [TabId, string[]][]> = {
  consumer: [
    ["products", ["/products", "/product", "/analysis", "/analyzed", "/brands", "/sunscreens", "/spf"]],
    ["compare", ["/compare"]],
    ["learn", ["/education", "/learn", "/blog", "/ingredients", "/courses", "/standard"]],
  ],
  brand: [
    ["readiness", ["/for-brands/readiness"]],
    ["certification", ["/for-brands", "/pitch"]],
    ["standard", ["/standard"]],
    ["directory", ["/directory"]],
  ],
};
const YOURS = ["/account", "/auth", "/shelf-score", "/routine", "/verify", "/about", "/contact", "/privacy-policy", "/terms-of-use", "/refund-policy", "/delivery-policy", "/disclaimer"];

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** The tab a page belongs to; null for a page that is in none (a wrong address). */
export function tabOf(path: string, side: Side): TabId | null {
  if (path === "/") return side === "consumer" ? "home" : null;
  if (YOURS.some((p) => under(path, p))) return "you";
  return PREFIXES[side].find(([, prefixes]) => prefixes.some((p) => under(path, p)))?.[0] ?? null;
}

/** The switches to show on this page, or none. Only the listed screens have them, not the pages opened from them. */
export function sectionsOf(path: string, side: Side): Place[] {
  const tab = tabOf(path, side);
  const list = (tab && SECTIONS[side][tab]) || [];
  return list.some((p) => p.href === path) ? list : [];
}

/** A tab's own screen, or one of its switches: the logo shows there. Everywhere else there is a Back button. */
export function isRootScreen(path: string, side: Side): boolean {
  return TABS[side].some((t) => t.href === path) || sectionsOf(path, side).length > 0;
}

/** Where Back goes for someone who arrived straight on this page (from a search engine or a shared link). */
export function parentOf(path: string, side: Side): Place {
  const tab = tabOf(path, side);
  const home = TABS[side][0];
  if (!tab) return home;
  const section = (SECTIONS[side][tab] ?? []).filter((p) => p.href !== path && under(path, p.href));
  if (section.length) return section.sort((a, b) => b.href.length - a.href.length)[0];
  const { label, href } = TABS[side].find((t) => t.id === tab) ?? home;
  return href === path ? home : { label, href };
}

/** The name of a page Back returns to, when it is one people know by name; otherwise "Back". */
export function placeName(path: string, side: Side): string {
  const known = [...TABS[side], ...Object.values(SECTIONS[side]).flat()];
  return sectionsOf(path, side).find((p) => p.href === path)?.label ?? known.find((p) => p.href === path)?.label ?? "Back";
}

/** The pages opened so far in this tab. `popped`: the browser went back or forward, rather than a link being
    pressed. Only then is a page we have already been to a step back; pressed again, it is a new step. */
export function nextTrail(trail: string[], path: string, popped: boolean): string[] {
  if (trail.at(-1) === path) return trail;
  const seen = popped ? trail.lastIndexOf(path) : -1;
  return seen >= 0 ? trail.slice(0, seen + 1) : [...trail, path];
}

/** How a full page load came about, and the page of ours it came from (null: somewhere else, or typed in). */
export type Arrival = { type: "navigate" | "reload" | "back_forward"; from: string | null };

/** The trail to carry on with after a full page load, or null to start afresh. Only when the page before in
    the browser's history is the one Back will name, so Back never says one place and goes to another. */
export function resumeTrail(stored: unknown, path: string, { type, from }: Arrival): string[] | null {
  if (!Array.isArray(stored) || !stored.length || !stored.every((p) => typeof p === "string")) return null;
  if (type === "navigate") return from !== null && stored.at(-1) === from ? nextTrail(stored, path, false) : null;
  if (stored.at(-1) === path) return stored;
  return type === "back_forward" && stored.at(-2) === path ? stored.slice(0, -1) : null;
}

/** The tab bar is for the public site: the admin area and pages made for printing go without. */
export const hasTabBar = (path: string) => !under(path, "/admin") && !path.endsWith("/print");
