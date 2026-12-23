/** Ingredient lists typed in by the owner from a product's own pack, or from the pack photo shown on the brand's own page, for products whose brand
 *  and INKEE Decoder print no list we can read as text (Humuss's sunscreen shows three key-ingredient icons and its gallery has no ingredient panel; the only composition on the page is a manufacturer's safety data sheet of raw-material trade names, which is not an INCI list, so the list has to come from the pack itself).
 *
 *  This is a decision, so it lives in the repository and not in the database: every entry is a reviewed change with its date and where the list was read,
 *  and the frozen re-run runner, whose child process cannot reach the database, reads exactly the same entries as the live site.
 *
 *  An entry is used only when no primary source (Decoder, the brand's page, Nykaa) gave a list for the product. It is matched on the brand and an exact,
 *  order-insensitive product name: never by containment, so a variant (another shade, size or SPF) never borrows another product's list. Each entry
 *  is checked by `checkOwnerSupplied` in the tests, so a malformed one fails CI rather than publishing.
 *
 *  Never add a list from memory, a retailer listing, or a model. Copy it letter for letter from the pack or the pack photo.
 *
 *  An entry looks like:
 *    {
 *      brands: ["Humuss Beauty", "Humuss"],
 *      productNames: ["Sun-sational - SPF 50 Hyaluronic Acid Sunscreen", "<the retailer title the shopper searched, if different>"],
 *      sourceUrl: "https://humussbeauty.com/products/sun-sational-spf-50-sunscreen",
 *      quote: "Aqua, ...",             // the list exactly as printed, commas and all
 *      suppliedOn: "2026-11-01",
 *      note: "Back-of-pack photo sent by the owner, 2026-11-01",
 *    }
 */
import type { OwnerSuppliedEntry } from "@/lib/owner-supplied-inci";

export const OWNER_SUPPLIED_INCI: OwnerSuppliedEntry[] = [
  {
    brands: ["Brinton", "UV Doux"],
    productNames: ["UV Doux Junior Mineral Fluid Sunscreen SPF 50 PA++++"],
    // The page shows the product, but its text describes another one (D-TAN Aqua Sunscreen Lotion) and prints no ingredient list.
    sourceUrl: "https://www.uvdoux.com/uvdouxjunior",
    quote: "Zinc Oxide, Aqua, Dimethicone, C15-19 Alkane, Glycerin, Neopentyl Glycol Diheptanoate, Silica, Triisostearin, Isododecane, Lauryl PEG-9 Polydimethylsiloxyethyl Dimethicone, Cetyl Dimethicone, Magnesium Sulfate, Panthenol, Polyhydroxystearic Acid, Sodium Chloride, Triethoxycaprylylsilane, Dimethicone/PEG-10/15 Crosspolymer, Glyceryl Heptanoate, Propanediol, Disteardimonium Hectorite, Dimethicone/Vinyl Dimethicone Crosspolymer, Propylene Carbonate, Xanthan Gum, Glycine soja Oil, Caprylhydroxamic Acid, Trisodium Ethylenediamine Disuccinate, Dipropylene Glycol, Calendula officinalis Flower Extract, Sodium Citrate, Tocopherol.",
    suppliedOn: "2026-12-23",
    note: "Typed by the owner from the product's pack, 2026-12-23. Two full stops between names (after Triisostearin and after Lauryl PEG-9 Polydimethylsiloxyethyl Dimethicone) are written as commas.",
  },
];
