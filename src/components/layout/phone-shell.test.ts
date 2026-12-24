import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TABS } from "@/lib/app-shell";
import { FOOTER_LINKS } from "@/components/footer-links";
import { MENUS } from "./nav-menus";
import manifest from "@/app/manifest";

/* The phone shell: a tab bar and a slim top bar in place of the hamburger menu and the footer
   (owner decision, 2026-12-24, reversing the removal of 2026-10-24). */
const root = join(__dirname, "..", "..");
const app = join(root, "app");
const pub = join(root, "..", "public");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const sources = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? sources(p) : /\.tsx$/.test(n) && !/\.test\./.test(n) ? [p] : [];
});
const pageExists = (href: string) => existsSync(join(app, href.split("#")[0], "page.tsx"));

describe("phone shell", () => {
  it("every tab, menu and You link opens a real page", () => {
    const links = [...Object.values(TABS).flat(), ...Object.values(MENUS).flat(), ...Object.values(FOOTER_LINKS).flatMap((g) => Object.values(g).flat())];
    for (const l of links) expect(pageExists(l.href), l.href).toBe(true);
  });

  it("every row on the account page opens a real page", () => {
    const hrefs = [...read("app/account/page.tsx").matchAll(/href[:=]\s*"(\/[^"]*)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThan(3);
    for (const h of hrefs) expect(pageExists(h), h).toBe(true);
  });

  it("the footer is desktop only, and its links are in the You tab", () => {
    expect(read("components/Footer.tsx")).toContain('<footer className="hidden lg:block');
    expect(read("app/account/page.tsx").match(/<YouLinks \/>/g)).toHaveLength(3); // loading, signed out, signed in
  });

  it("nothing fixed to the bottom of the screen sits under the tab bar", () => {
    for (const f of ["components/compare/CompareTray.tsx", "components/compare/CompareNotice.tsx", "components/site-copy/SiteCopy.tsx", "components/layout/SiteChrome.tsx"]) expect(read(f), f).toContain("var(--tab-h)");
  });

  it("bars that stick under the top bar use its real height, not 64px", () => {
    const stale = sources(root).filter((f) => /(^|["'\s`])sticky top-(16|\[64px\])/.test(readFileSync(f, "utf8")));
    // Pages that redirect elsewhere (next.config.ts) and are never drawn.
    expect(stale.map((f) => f.slice(root.length + 1)).filter((f) => f !== "app/services/page.tsx")).toEqual([]);
  });
});

describe("added to the Home Screen", () => {
  it("opens full screen, with icons that exist", () => {
    const m = manifest();
    expect(m.display).toBe("standalone");
    for (const i of m.icons ?? []) expect(existsSync(join(pub, i.src)), i.src).toBe(true);
    expect(existsSync(join(app, "apple-icon.png"))).toBe(true);
  });

  it("keeps only the offline page and what it uses, never a page or a rating", () => {
    const sw = readFileSync(join(pub, "sw.js"), "utf8");
    const files = [...sw.match(/const FILES = \[(.*?)\]/)![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(files).toEqual(["/offline.html", "/logo-144.webp", "/fonts/CooperBTW01-Light.woff2"]);
    for (const f of files) expect(existsSync(join(pub, f)), f).toBe(true);
    expect(sw).not.toMatch(/\.put\(/);
  });
});
