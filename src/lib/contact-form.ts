/* Shared by the /contact form and /api/contact. */

export const CONTACT_TOPICS = [
  { value: "brand-certification", label: "Brand certification" },
  { value: "consumer-question", label: "Consumer question" },
  { value: "inaccuracy", label: "Report an inaccuracy" },
  { value: "volunteer", label: "Volunteering" },
  { value: "scientific-committee", label: "Scientific Committee" },
  { value: "press", label: "Press & media" },
  { value: "other", label: "Other" },
] as const;

export type JoinTopic = "volunteer" | "scientific-committee";

/** The form, scrolled into view with the topic chosen: where the "Come build it with us" links go. */
export const joinHref = (topic: JoinTopic) => `/contact?topic=${topic}#message`;

/** "Report an inaccuracy" on a product page: the topic chosen and the product already named, so the reader only writes what is wrong. */
export const reportHref = (slug: string, product: string) => `/contact?${new URLSearchParams({ topic: "inaccuracy", product, page: slug })}#message`;

/** The product a report is about, read from that link. Null unless it names a page of ours; the name is only ever shown and emailed as plain text. */
export function reportedProduct(params: { get(name: string): string | null }): { name: string; page: string } | null {
  const slug = params.get("page") ?? "";
  const name = (params.get("product") ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  return params.get("topic") === "inaccuracy" && name && /^[a-z0-9][a-z0-9-]{0,199}$/.test(slug) ? { name, page: `https://thecleansheet.in/analysis/${slug}` } : null;
}

/** For these topics the form says what it is for and what to write, so nobody faces an empty box. */
export const JOIN_FORM: Record<JoinTopic | "inaccuracy", { title: string; ask: string; hint: string }> = {
  inaccuracy: {
    title: "Report an inaccuracy",
    ask: "What looks wrong?",
    hint: "Tell us what the page says and what it should say. A link to the source or a photo of the pack helps us check it faster.",
  },
  volunteer: {
    title: "Volunteer with us",
    ask: "How would you like to help?",
    hint: "What you’re good at, and roughly how much time you have. A few lines is plenty.",
  },
  "scientific-committee": {
    title: "Join the Scientific Committee",
    ask: "Tell us about your work",
    hint: "Your field, your qualifications and a link to your profile. Please mention any ties to beauty brands.",
  },
};

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_MESSAGE = 5000;
