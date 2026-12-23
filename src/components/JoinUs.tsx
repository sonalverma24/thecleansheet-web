import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { T } from "@/components/site-copy/SiteCopy";
import type { Side } from "@/lib/audience";
import { joinHref, type JoinTopic } from "@/lib/contact-form";

/* "Come build it with us", on both sides of the site. The same two invitations, worded for who is reading;
   each side leads with the one its readers are likelier to take.

   Each row is one large link to the contact form with its topic chosen. The headline steps back so the two
   choices are the loudest thing here. The arrow and underlined action are always there: hover only adds to them. */

type Row = { topic: JoinTopic; title: string; body: string; action: string };

const COPY: Record<Side, { title: string; lead: string; rows: Row[]; note?: string }> = {
  consumer: {
    title: "Like what we’re building? Come build it with us.",
    lead: "Two ways in. One needs your time, the other your expertise.",
    rows: [
      {
        topic: "volunteer",
        title: "Volunteer",
        body: "Help change the way the world looks at beauty claims. Tell us what you’re good at, and we’ll find where it fits.",
        action: "Offer your time",
      },
      {
        topic: "scientific-committee",
        title: "Scientific Committee",
        body: "The committee helped shape our standard. If you work in cosmetic science, toxicology or dermatology, help shape what comes next.",
        action: "Put yourself forward",
      },
    ],
  },
  brand: {
    title: "Want a higher bar for beauty? Help us set it.",
    lead: "You know how products get made and how claims get written. The standard needs people like you.",
    rows: [
      {
        topic: "scientific-committee",
        title: "Scientific Committee",
        body: "The committee helped shape the standard on this page. If you’re a cosmetic scientist, toxicologist or dermatologist, help shape what comes next.",
        action: "Put yourself forward",
      },
      {
        topic: "volunteer",
        title: "Volunteer",
        body: "You’ve seen how a claim gets onto a pack. Help change the way the world looks at one.",
        action: "Offer your time",
      },
    ],
    note: "Joining us won’t affect certification. Only the evidence can.",
  },
};

const WRAP = "mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-12";
const EASE = "duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none";

export default function JoinUs({ side }: { side: Side }) {
  const { title, lead, rows, note } = COPY[side];
  return (
    <section id="join" aria-labelledby="join-title" className="scroll-mt-20 bg-ink-950 py-16 text-white md:py-28">
      <div className={`${WRAP} grid gap-5 md:grid-cols-[1.4fr_1fr] md:items-end md:gap-12`}>
        <h2 id="join-title" className="max-w-[560px] font-display text-[34px] font-light leading-[1.08] tracking-[-0.025em] !text-white [text-wrap:balance] md:text-[44px]">
          <T k={`join.${side}.title`}>{title}</T>
        </h2>
        <p className="text-[17px] leading-[1.6] text-white/85 [text-wrap:pretty] md:text-[18px]"><T k={`join.${side}.lead`}>{lead}</T></p>
      </div>

      <ul className="mt-10 border-b border-white/25 md:mt-16">
        {rows.map((r) => (
          <li key={r.topic} className="border-t border-white/25">
            <Link
              href={joinHref(r.topic)}
              className="group relative isolate block overflow-hidden focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-white"
            >
              {/* The highlighter from "Five things a pack says", drawn across the whole row. */}
              <span aria-hidden className={`absolute inset-0 -z-10 origin-left scale-x-0 bg-yellow-500 transition-transform ${EASE} group-hover:scale-x-100 group-focus-visible:scale-x-100 group-active:scale-x-100`} />
              <span className={`${WRAP} grid gap-x-12 gap-y-4 py-8 transition-colors ${EASE} group-hover:text-ink-950 group-focus-visible:text-ink-950 group-active:text-ink-950 md:grid-cols-[1.4fr_1fr] md:items-center md:py-12`}>
                <h3 className="font-display text-[clamp(44px,12.5vw,60px)] font-light leading-[0.98] tracking-[-0.04em] !text-inherit md:text-[clamp(56px,7vw,92px)]">
                  <T k={`join.${side}.${r.topic}.title`}>{r.title}</T>
                </h3>
                <span className="block">
                  <span className="block text-[17px] leading-[1.55]"><T k={`join.${side}.${r.topic}.body`}>{r.body}</T></span>
                  <span className={`mt-4 inline-flex items-center gap-2 text-[17px] font-bold text-yellow-500 underline decoration-1 underline-offset-[6px] transition-colors ${EASE} group-hover:text-ink-950 group-focus-visible:text-ink-950 group-active:text-ink-950`}>
                    <T k={`join.${side}.${r.topic}.action`}>{r.action}</T>
                    <ArrowRight size={18} aria-hidden className={`transition-transform ${EASE} group-hover:translate-x-1.5`} />
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {note && <p className={`${WRAP} mt-6 text-[15px] leading-[1.55] text-white/85`}><T k={`join.${side}.note`}>{note}</T></p>}
    </section>
  );
}
