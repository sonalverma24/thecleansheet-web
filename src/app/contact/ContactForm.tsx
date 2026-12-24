"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { CONTACT_TOPICS, JOIN_FORM, MAX_MESSAGE, reportedProduct } from "@/lib/contact-form";

const LABEL = "block text-[14px] font-bold text-[#282828] mb-1.5";
const FIELD = "w-full border border-ink-500 rounded-lg px-4 py-3 text-[16px] text-[#282828] placeholder:text-ink-600 bg-white focus:outline-none focus:border-[#248179] focus:shadow-[0_0_0_3px_rgba(36,129,121,0.25)] transition-shadow";

type State = { at: "idle" | "sending" | "sent" } | { at: "failed"; reason: string; mailto: string };

const HEADING = "mb-6 text-xl font-medium text-ink-950";

/** The form with the topic named in the address (?topic=volunteer) already chosen. */
export function ContactFormFromLink() {
  const params = useSearchParams();
  const asked = params.get("topic");
  const about = reportedProduct(params);
  const topic = CONTACT_TOPICS.find((t) => t.value === asked)?.value ?? "";
  return <ContactForm key={`${topic} ${about?.page ?? ""}`} initialTopic={topic} about={about} />;
}

export default function ContactForm({ initialTopic = "", about = null }: { initialTopic?: string; about?: { name: string; page: string } | null }) {
  const [topic, setTopic] = useState(initialTopic);
  const join = topic in JOIN_FORM ? JOIN_FORM[topic as keyof typeof JOIN_FORM] : null;
  const [state, setState] = useState<State>({ at: "idle" });

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state.at === "sending") return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    // The product a report is about travels at the top of the message, so the email says it even if the reader does not.
    if (about && topic === "inaccuracy") data.message = `Product: ${about.name}\nPage: ${about.page}\n\n${data.message ?? ""}`;
    const mailto = `mailto:hello@thecleansheet.in?subject=${encodeURIComponent("Message from the website")}&body=${encodeURIComponent((data.message ?? "").slice(0, 1500))}`;
    setState({ at: "sending" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      if (res.ok) return setState({ at: "sent" });
      const answer = (await res.json().catch(() => ({}))) as { error?: string };
      setState({ at: "failed", reason: res.status < 500 && answer.error ? answer.error : "Your message didn't go through.", mailto });
    } catch {
      setState({ at: "failed", reason: "Your message didn't go through. Check your connection.", mailto });
    }
  }

  if (state.at === "sent") {
    return (
      <div role="status" className="rounded-[14px] bg-[#e3f1ef] p-6 sm:p-8">
        <p className="font-display font-light text-[28px] leading-tight text-[#282828]">Message sent.</p>
        <p className="mt-2 text-[16px] leading-[1.6] text-[#4a4a4a]">Thank you. We reply within 2 business days, to the email you gave.</p>
      </div>
    );
  }

  return (
    <>
    <h2 className={HEADING}>{join?.title ?? "Send us a message"}</h2>
    <form onSubmit={submit} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="contact-name" className={LABEL}>Name</label>
          <input id="contact-name" name="name" type="text" autoComplete="name" required maxLength={120} className={FIELD} />
        </div>
        <div>
          <label htmlFor="contact-company" className={LABEL}>Company <span className="font-normal text-ink-700">(optional)</span></label>
          <input id="contact-company" name="company" type="text" autoComplete="organization" maxLength={160} className={FIELD} />
        </div>
      </div>
      <div>
        <label htmlFor="contact-email" className={LABEL}>Email</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={254} className={FIELD} />
      </div>
      <div>
        <label htmlFor="contact-topic" className={LABEL}>What is it about?</label>
        <select id="contact-topic" name="topic" value={topic} onChange={(e) => setTopic(e.target.value)} className={FIELD}>
          <option value="">Select an option</option>
          {CONTACT_TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      {about && topic === "inaccuracy" && (
        <p className="rounded-lg bg-[#e3f1ef] px-4 py-3 text-[15px] leading-[1.5] text-[#282828]">About: <strong className="font-bold">{about.name}</strong></p>
      )}
      <div>
        <label htmlFor="contact-message" className={LABEL}>{join?.ask ?? "Message"}</label>
        {join && <p id="contact-hint" className="-mt-0.5 mb-2 text-[15px] leading-[1.5] text-ink-700">{join.hint}</p>}
        <textarea id="contact-message" name="message" aria-describedby={join ? "contact-hint" : undefined} rows={5} required maxLength={MAX_MESSAGE - 450} className={`${FIELD} resize-y`} />
      </div>
      {/* Hidden from people; a bot that fills every field gives itself away. */}
      <div className="hidden" aria-hidden="true">
        <label>Website <input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.at === "failed" && (
        <p role="alert" className="rounded-lg bg-[#fff2f1] px-4 py-3 text-[15px] leading-[1.5] text-[#8f2720]">
          {state.reason} You can also <a href={state.mailto} className="font-bold underline underline-offset-[3px]">send it from your own email</a>.
        </p>
      )}
      <button
        type="submit"
        disabled={state.at === "sending"}
        className="inline-flex items-center gap-2 min-h-[48px] rounded-lg bg-[#248179] hover:bg-[#1d6b64] active:scale-[0.98] disabled:opacity-60 px-6 text-[15px] font-bold text-white transition-[background-color,transform]"
      >
        {state.at === "sending" ? "Sending…" : <>Send message <ArrowRight size={15} aria-hidden /></>}
      </button>
    </form>
    </>
  );
}
