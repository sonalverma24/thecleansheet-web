/* Shared by the /contact form and /api/contact. */

export const CONTACT_TOPICS = [
  { value: "brand-certification", label: "Brand certification" },
  { value: "consumer-question", label: "Consumer question" },
  { value: "volunteer", label: "Volunteering" },
  { value: "scientific-committee", label: "Scientific Committee" },
  { value: "press", label: "Press & media" },
  { value: "other", label: "Other" },
] as const;

export type JoinTopic = "volunteer" | "scientific-committee";

/** The form, scrolled into view with the topic chosen: where the "Come build it with us" links go. */
export const joinHref = (topic: JoinTopic) => `/contact?topic=${topic}#message`;

/** For these topics the form says what it is for and what to write, so nobody faces an empty box. */
export const JOIN_FORM: Record<JoinTopic, { title: string; ask: string; hint: string }> = {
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
