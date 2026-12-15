/** The paid guides. The PDFs are NOT in this repository (it is public): each one is a file in the
    private Supabase Storage bucket PAID_GUIDES_BUCKET, served only by /api/paid-guides/[slug]/file. */
export const PAID_GUIDES_BUCKET = "paid-guides";

export const LITTLE_LABELS = {
  slug: "little-labels",
  title: "Little Labels.",
  subtitle: "How conscious parents buy baby care.",
  /** What is charged, in paise. The server reads it from here, never from the browser. */
  amount: 19900,
  /** Shown crossed out beside the price. Display only: never charged. */
  valueAmount: 299900,
  currency: "INR",
  file: "little-labels.pdf",
  downloadName: "The Clean Sheet - Little Labels Complete Guide.pdf",
  href: "/learn/guides/little-labels",
} as const;

export type PaidGuide = typeof LITTLE_LABELS;

export function findPaidGuide(slug: string): PaidGuide | undefined {
  return slug === LITTLE_LABELS.slug ? LITTLE_LABELS : undefined;
}

const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

export function priceLabel(guide: PaidGuide): string {
  return rupees(guide.amount);
}

export function valueLabel(guide: PaidGuide): string {
  return rupees(guide.valueAmount);
}
