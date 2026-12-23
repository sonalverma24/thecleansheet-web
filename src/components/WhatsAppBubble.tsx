"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WHATSAPP_COMMUNITY_URL, WHATSAPP_FOUNDER_COMMUNITY_URL } from "@/lib/site-links";
import { useSide } from "@/lib/use-side";

/* Each side of the site has its own community. */
const COMMUNITY = {
  consumer: { link: WHATSAPP_COMMUNITY_URL, name: "The Clean Sheet WhatsApp Community", title: "Join The Clean Sheet™ community", note: "Science-backed beauty tips, ingredient alerts, and early access. Straight to your WhatsApp." },
  brand: { link: WHATSAPP_FOUNDER_COMMUNITY_URL, name: "The Clean Sheet founder community on WhatsApp", title: "Join the founder community", note: "For founders making evidence-led personal care." },
};

export default function WhatsAppBubble() {
  const community = COMMUNITY[useSide()];
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // On mobile the bubble tucks away while the reader scrolls down through
  // content and returns when they scroll up or reach the top, so it never
  // permanently occludes the page. (Desktop keeps it always visible.)
  const [hidden, setHidden] = useState(false);
  // On the home page the first screen holds the product search, so on mobile the
  // bubble waits until the reader has scrolled past it.
  const [atTop, setAtTop] = useState(true);
  const waiting = usePathname() === "/" && atTop;
  const lastY = useRef(0);
  const button = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setAtTop(y < window.innerHeight);
      const goingDown = y > lastY.current;
      // Ignore tiny jitters; always show near the very top.
      if (Math.abs(y - lastY.current) > 6) {
        setHidden(goingDown && y > 120);
        lastY.current = y;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // The browser may have restored a scroll position before this ran.
    const first = requestAnimationFrame(onScroll);
    return () => {
      cancelAnimationFrame(first);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (dismissed) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col-reverse items-end pointer-events-none transition-all duration-300 ${
        hidden || waiting ? "translate-y-24 opacity-0 invisible sm:translate-y-0 sm:opacity-100 sm:visible" : ""
      }`}
      style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onFocus={(e) => {
        // Keyboard focus only: a tap on the button should go straight to WhatsApp.
        if (e.target.matches(":focus-visible")) setExpanded(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !expanded) return;
        button.current?.focus();
        setExpanded(false);
      }}
    >
      {/* Floating button */}
      <a
        href={community.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Join ${community.name}`}
        ref={button}
        className="pointer-events-auto relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-xl shadow-green-500/30 transition-transform duration-200 hover:scale-110 active:scale-95"
        style={{ background: "linear-gradient(135deg, #25D366 0%, #128C7E 100%)" }}
      >
        {/* Pulse ring */}
        <span className="absolute inset-0 rounded-full animate-ping opacity-20"
          style={{ background: "#25D366" }} />
        <WhatsAppIcon size={26} className="text-white relative z-10" />
      </a>

      {/* Expanded card. Inert while closed, so its links cannot be reached unseen. It follows the button in the page order, so Tab goes button, then card. */}
      <div
        inert={!expanded}
        className={`pb-2 transition-all duration-300 origin-bottom-right ${
          expanded
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-95 translate-y-2 pointer-events-none"
        }`}
      >
        <div className="bg-white rounded-2xl shadow-2xl shadow-black/15 border border-green-100 w-60 sm:w-64 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#25D366] to-[#128C7E] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <WhatsAppIcon size={18} className="text-white" />
              <span className="text-white text-xs font-medium tracking-wide">WhatsApp Community</span>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
              className="text-white/70 hover:text-white transition-colors text-lg leading-none"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
          {/* Body */}
          <div className="px-4 py-3.5">
            <p className="text-ink-800 text-[13px] font-normal leading-snug mb-1">
              {community.title}
            </p>
            <p className="text-ink-400 text-[11px] leading-relaxed mb-3.5">
              {community.note}
            </p>
            <a
              href={community.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-medium py-2.5 rounded-xl transition-colors"
            >
              <WhatsAppIcon size={13} className="text-white" />
              Join for free →
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function WhatsAppIcon({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}
