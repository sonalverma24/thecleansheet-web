/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · Editorial analysis pages

   A product whose analysis was written by hand gets its own page at its usual /analysis/<slug> address, in place of the page built from the stored
   review. One entry per slug. The stored review still supplies the page's title, description and structured data, and the product's tile and
   rating everywhere else on the site are unchanged.

   The Derma Co 2.5% Benzoyl Peroxide Gel Face Wash is the first (owner's call, 2026-12-02): a one-off exception while the format is tested. Its
   Yellow rating on this page does not change the product's colour in lists or the site's rules.
──────────────────────────────────────────────────────────────── */

import type { ReactNode } from "react";
import { DERMA_CO_BPO_BODY } from "./derma-co-bpo-body";
import { EditorialControls } from "./EditorialControls";
import "./derma-co-bpo.css";

function DermaCoBpoFaceWash() {
  return (
    <div id="tcs-editorial" className="tcs-ed bg-white">
      <div dangerouslySetInnerHTML={{ __html: DERMA_CO_BPO_BODY }} />
      <EditorialControls rootId="tcs-editorial" />
    </div>
  );
}

export const EDITORIAL_PAGES: Record<string, () => ReactNode> = {
  "the-derma-co-2-5-benzoyl-peroxide-gel-face-wash": DermaCoBpoFaceWash,
};

/** The editorial page for a slug, rendered, or null when the product has none. */
export const renderEditorialPage = (slug: string): ReactNode | null => (EDITORIAL_PAGES[slug] ? EDITORIAL_PAGES[slug]() : null);
