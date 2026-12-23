/* Shared by the /contact form and /api/contact. */

export const CONTACT_TOPICS = [
  { value: "brand-certification", label: "Brand certification" },
  { value: "consumer-question", label: "Consumer question" },
  { value: "press", label: "Press & media" },
  { value: "other", label: "Other" },
] as const;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_MESSAGE = 5000;
