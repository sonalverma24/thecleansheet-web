"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Share, SquarePlus, X } from "lucide-react";
import { track } from "@/lib/analytics";
import { installWay, isAndroid, shouldOffer } from "@/lib/install-prompt";
import { onRecentChange, parseRecent, readRecent } from "@/lib/recent-products";

/* On phones, from the second product someone opens: a card above the tab bar offering the site as an app.
   Android opens its own install dialog. An iPhone has none, so the button shows the two steps instead.
   It covers nothing that needs an answer: the page stays usable behind it. */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const CLOSED = "tcs-app-offer-closed";
const DELAY = 2500; // let the product be seen first

/* The browser announces its dialog once per page load, often long before the second product, so it is kept here. */
let dialog: InstallEvent | null = null;
let closedNow = false; // for a browser that blocks storage
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());

function close() {
  closedNow = true;
  try { window.localStorage.setItem(CLOSED, String(Date.now())); } catch { /* closed for this page load only */ }
  changed();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    if (!isAndroid(navigator.userAgent)) return; // computers keep the browser's own install button
    e.preventDefault();
    dialog = e as InstallEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    dialog = null;
    track("app_installed");
    close();
  });
}

function subscribe(f: () => void) {
  listeners.add(f);
  const off = onRecentChange(f);
  return () => { listeners.delete(f); off(); };
}

function offerFor(path: string): "button" | "steps" | null {
  if (closedNow) return null;
  let closedAt = "";
  try { closedAt = window.localStorage.getItem(CLOSED) ?? ""; } catch { /* never closed, as far as we know */ }
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (!shouldOffer({ path, products: parseRecent(readRecent()).length, closedAt, standalone, now: Date.now() })) return null;
  return installWay(navigator.userAgent, dialog !== null);
}

export default function InstallPrompt() {
  const path = usePathname() ?? "/";
  const way = useSyncExternalStore(subscribe, () => offerFor(path), () => null);
  return way ? <Card key={way} way={way} /> : null;
}

function Card({ way }: { way: "button" | "steps" }) {
  const [ready, setReady] = useState(false);
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setReady(true);
      track("app_offer_shown", { way });
    }, DELAY);
    return () => clearTimeout(t);
  }, [way]);

  if (!ready) return null;

  async function install() {
    track("app_offer_pressed", { way });
    if (way === "steps") return setSteps(true);
    const d = dialog;
    if (!d) return;
    try {
      await d.prompt(); // can be used once only
      track("app_offer_answered", { outcome: (await d.userChoice).outcome });
    } catch { /* the browser refused to open it */ }
    dialog = null;
    close();
  }

  return (
    <section
      aria-label="Get The Clean Sheet app"
      className="lg:hidden print:hidden fixed inset-x-3 bottom-[calc(0.75rem+max(var(--tab-h),env(safe-area-inset-bottom)))] z-[45] mx-auto max-w-[480px] rounded-2xl border border-[#e5dfd6] bg-white p-4 shadow-[0_12px_40px_rgba(40,40,40,0.18)]"
    >
      <button type="button" onClick={() => { track("app_offer_closed", { way }); close(); }} aria-label="Close" className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-[#4a4a4a]">
        <X size={18} aria-hidden />
      </button>
      <div className="flex items-center gap-3 pr-9">
        <Image src="/icons/icon-192.png" alt="" width={48} height={48} className="flex-none rounded-xl border border-[#e5dfd6]" />
        <div>
          <p className="text-[16px] font-bold leading-snug text-[#282828]">Get The Clean Sheet app</p>
          <p className="mt-0.5 text-[14px] leading-snug text-[#4a4a4a]">Free, and one tap away the next time you shop.</p>
        </div>
      </div>
      <div aria-live="polite">
        {steps && (
          <ol className="mt-3 flex flex-col gap-2.5 border-t border-[#e5dfd6] pt-3 text-[15px] leading-snug text-[#282828]">
            <li className="flex items-start gap-2.5">
              <Share size={19} aria-hidden className="mt-0.5 flex-none text-[#248179]" />
              <span>Tap <b>Share</b> in your browser. If you can’t see it, tap <b>•••</b> first.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <SquarePlus size={19} aria-hidden className="mt-0.5 flex-none text-[#248179]" />
              <span>Scroll down, tap <b>Add to Home Screen</b>, then <b>Add</b>.</span>
            </li>
          </ol>
        )}
      </div>
      {!steps && (
        <button type="button" onClick={install} className="mt-3 min-h-[48px] w-full rounded-lg bg-[#248179] px-4 text-[16px] font-bold text-white transition-colors hover:bg-[#1d6b64]">
          {way === "button" ? "Install the app" : "Show me how"}
        </button>
      )}
    </section>
  );
}
