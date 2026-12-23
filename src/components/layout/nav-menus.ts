import type { Side } from '@/lib/audience';

/* The header menu for each side of the site, shared by the desktop bar and the phone drawer.
   Each Community item scrolls to that page's community write-up; the WhatsApp
   join buttons live inside those write-ups. */

export type NavMenuItem = { label: string; href: string };

export const MENUS: Record<Side, NavMenuItem[]> = {
  consumer: [
    { label: 'Products', href: '/products#registry' },
    { label: 'Compare', href: '/compare' },
    // Not just "Brands": it would sit under the "For brands" switch and read as the same thing.
    { label: 'Browse brands', href: '/brands' },
    { label: 'Ingredients', href: '/ingredients' },
    { label: 'Education', href: '/education' },
    { label: 'Shelf Score', href: '/shelf-score' },
    { label: 'Community', href: '/#community' },
  ],
  brand: [
    { label: 'Certification', href: '/for-brands' },
    { label: 'Readiness score', href: '/for-brands/readiness' },
    { label: 'Standard', href: '/standard' },
    { label: 'Standards register', href: '/standard/register' },
    { label: 'Directory', href: '/for-brands#directory' },
    { label: 'Community', href: '/for-brands#community' },
  ],
};

/* A menu link to the page you are already on (no #part) goes back to its top:
   Next.js does not scroll on a same-page link, so do it here. */
export function scrollTopIfSamePage(href: string) {
  if (!href.includes('#') && href === window.location.pathname) window.scrollTo({ top: 0, behavior: 'smooth' });
}
