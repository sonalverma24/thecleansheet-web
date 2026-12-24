/* The site's secondary links: the desktop footer and, on phones, the You tab (YouLinks.tsx). One list, so the two cannot drift apart. */

import type { Side } from "@/lib/audience";

export const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export type FooterLink = { href: string; label: string };

const ABOUT: FooterLink[] = [
  { href: "/about",          label: "About"          },
  { href: "/contact",        label: "Contact"        },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms-of-use",   label: "Terms of Use"   },
  { href: "/refund-policy",  label: "Refunds and Cancellation" },
  { href: "/delivery-policy", label: "Shipping and Delivery" },
  { href: "/disclaimer",     label: "Disclaimer"     },
];

/* Each side gets its own links, plus one to the other side. */
export const FOOTER_LINKS: Record<Side, Record<string, FooterLink[]>> = {
  consumer: {
    Verify: [
      { href: "/products", label: "Check a Product"           },
      { href: "/verify",   label: "Certified Registry (soon)" },
    ],
    Education: [
      { href: "/learn",        label: "Learn"               },
      { href: "/blog",         label: "Reads"               },
      { href: "/ingredients",  label: "Ingredient Glossary" },
    ],
    Standard: [
      { href: "/standard",        label: "The Standard"   },
      { href: "/standard/claims", label: "Claims Library" },
    ],
    About: [...ABOUT, { href: "/#join", label: "Join Us" }, { href: "/for-brands", label: "For Brands" }],
  },
  brand: {
    Certification: [
      { href: "/for-brands",           label: "Get certified"             },
      { href: "/for-brands/readiness", label: "Readiness Score"           },
      { href: "/verify",               label: "Certified Registry (soon)" },
    ],
    Standard: [
      { href: "/standard",          label: "The Standard"       },
      { href: "/standard/claims",   label: "Claims Library"     },
      { href: "/standard/register", label: "Standards Register" },
    ],
    Sourcing: [
      { href: "/directory", label: "Sourcing Directory" },
    ],
    About: [...ABOUT, { href: "/for-brands#join", label: "Join Us" }, { href: "/", label: "For Consumers" }],
  },
};

/** The owner can edit each label, so its key must not change: "For Brands" keeps the one it has always had. */
export const linkKey = ({ href, label }: FooterLink) => `footer.link.${label === "Get certified" ? "get-certified" : slug(href) || "for-consumers"}`;
