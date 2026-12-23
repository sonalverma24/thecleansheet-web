"use client";

/* For someone who has been here before: the analyses they opened, and how many are new since. A first-time visitor sees nothing.
   No reminders, streaks or countdowns: it helps a shopper who came back, and never presses anyone to. */

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { T } from "@/components/site-copy/SiteCopy";
import { track } from "@/lib/analytics";
import { newSince, onRecentChange, parseRecent, readRecent, readSince, saveRecent, startVisit, type RecentProduct } from "@/lib/recent-products";
import { isTileRoute } from "@/lib/tile-image";

const none = () => "";
const QUIET = "inline-flex min-h-[44px] items-center text-[15px] text-ink-700 underline underline-offset-4 hover:text-ink-950";

export default function PickUp({ times }: { times: number[] }) {
  const items = parseRecent(useSyncExternalStore(onRecentChange, readRecent, none));
  const since = useSyncExternalStore(onRecentChange, readSince, none);
  const [cleared, setCleared] = useState<RecentProduct[] | null>(null);
  useEffect(() => { startVisit(); }, []);

  const fresh = newSince(times, since);
  if (!items.length && !fresh && !cleared) return null;

  return (
    <section aria-labelledby="pick-up" className="bg-teal-50">
      <div className="mx-auto w-full max-w-[1200px] px-5 py-8 sm:px-8 md:py-10 lg:px-12">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h2 id="pick-up" className="font-display text-[28px] font-light leading-[1.1] tracking-[-0.02em] md:text-[34px]">
            {items.length || cleared ? <T k="consumer.pickup.title">Pick up where you left off.</T> : <T k="consumer.pickup.new">New since your last visit.</T>}
          </h2>
          {fresh > 0 && (
            <Link href="/products#registry" onClick={() => track("home_new_since_open", { count: fresh })} className="group inline-flex min-h-[44px] items-center gap-2 text-[16px] font-bold text-teal-700 underline decoration-1 underline-offset-[6px] hover:decoration-2">
              {fresh} {fresh === 1 ? "analysis" : "analyses"} added or updated since your last visit
              <ArrowRight size={17} aria-hidden className="flex-none transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          )}
        </div>
        {items.length > 0 && (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {items.map((p) => (
              <li key={p.slug}>
                <Link href={`/analysis/${p.slug}`} onClick={() => track("home_recent_open")} className="flex h-full min-h-[80px] items-center gap-3 rounded-lg bg-white p-2 pr-4 transition-shadow duration-200 hover:shadow-[0_2px_4px_rgba(40,40,40,0.06),0_10px_24px_rgba(40,40,40,0.10)]">
                  {p.image && (
                    <span className="relative size-16 flex-none">
                      <Image src={p.image} alt="" fill sizes="64px" unoptimized={isTileRoute(p.image)} className="object-contain" />
                    </span>
                  )}
                  <span className={`min-w-0 ${p.image ? "" : "pl-2"}`}>
                    {p.brand && <span className="block truncate text-[14px] text-ink-700">{p.brand}</span>}
                    <span className="line-clamp-2 text-[15px] font-bold leading-[1.3] text-ink-950">{p.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div role="status" className="mt-2 flex flex-wrap items-center gap-x-4 text-[15px] text-ink-700">
          {items.length > 0 ? (
            <>
              <span>This list stays in this browser.</span>
              <button type="button" className={QUIET} onClick={() => { setCleared(items); saveRecent([]); track("home_recent_clear"); }}>Clear it</button>
            </>
          ) : cleared && (
            <>
              <span>List cleared.</span>
              <button type="button" className={QUIET} onClick={() => { saveRecent(cleared); setCleared(null); }}>Undo</button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
