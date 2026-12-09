import type { NavMenuItem } from './NavMenu';

/* The two header menus, shared by the desktop bar and the phone drawer.
   Each Community item scrolls to that page's community write-up; the WhatsApp
   join buttons live inside those write-ups. */

export const CONSUMER_MENU: NavMenuItem[] = [
  { label: 'Products', href: '/products#registry' },
  { label: 'Brands', href: '/brands' },
  { label: 'Ingredients', href: '/ingredients' },
  { label: 'Community', href: '/#community' },
  { label: 'Education', href: '/education' },
];

export const BRAND_MENU: NavMenuItem[] = [
  { label: 'Certification', href: '/for-brands#certification' },
  { label: 'Community', href: '/for-brands#community' },
  { label: 'Directory', href: '/for-brands#directory' },
  { label: 'Standard', href: '/standard' },
  { label: 'Standards register', href: '/standard/register' },
  { label: 'Verify a certificate', href: '/verify' },
];
