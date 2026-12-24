'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Check, ChevronLeft, Share } from 'lucide-react';
import { track } from '@/lib/analytics';
import { SIDES } from '@/lib/audience';
import { isRootScreen, nextTrail, parentOf, placeName, resumeTrail, sectionsOf, type Arrival } from '@/lib/app-shell';
import { useSide } from '@/lib/use-side';

/* Phone and tablet top bar, one slim row. On a tab's own screen it is the logo and name. On a page
   opened from there it is Back (named after where it goes), the name in the middle so someone
   arriving from a search still sees whose site this is, and Share. The pages themselves are in the
   tab bar (TabBar.tsx). Its height is --bar-h in globals.css; bars that stick under it use that. */

export default function MobileHeader() {
  const pathname = usePathname() ?? '/';
  const side = useSide();
  const [trail, setTrail] = useState<string[]>([pathname]);
  const [poppedTo, setPoppedTo] = useState<string | null>(null);
  const next = nextTrail(trail, pathname, poppedTo === pathname);
  if (next !== trail) {
    setTrail(next);
    setPoppedTo(null);
  }

  // The browser's back or forward (our Back button included): fires before the page changes.
  useEffect(() => {
    const onPop = () => setPoppedTo(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // A reload, or a plain link that loads the whole page, would forget the way back: keep it for this visit.
  const resumed = useRef(false);
  useEffect(() => {
    if (!resumed.current) {
      resumed.current = true;
      const kept = keptTrail(pathname);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after load; the server cannot know it
      if (kept) setTrail(kept);
    }
    try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail.slice(-30))); } catch { /* storage blocked */ }
  }, [trail, pathname]);

  const root = isRootScreen(pathname, side);
  const sections = sectionsOf(pathname, side);

  return (
    <>
      <div className="lg:hidden print:hidden sticky top-0 z-50 border-b border-[#e5dfd6] bg-white pt-safe">
        {root ? (
          <div className="flex h-14 items-center px-4">
            <Link href={SIDES[side].home} aria-label="The Clean Sheet home" className="flex min-h-[44px] items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-144.webp" alt="" width={34} height={34} className="h-[34px] w-[34px] flex-none rounded-full" />
              <span className="whitespace-nowrap font-display text-[20px] font-light leading-none tracking-[-0.01em] text-[#282828]">The Clean Sheet</span>
            </Link>
            {side === 'brand' && <span className="ml-auto whitespace-nowrap text-[14px] text-[#248179]">For brands</span>}
          </div>
        ) : (
          <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2">
            <BackButton previous={next.at(-2)} pathname={pathname} />
            <Link href={SIDES[side].home} aria-label="The Clean Sheet home" className="flex min-h-[44px] items-center whitespace-nowrap font-display text-[17px] font-light text-[#282828]">The Clean Sheet</Link>
            <ShareButton key={pathname} />
          </div>
        )}
      </div>

      {sections.length > 0 && (
        <nav aria-label="In this tab" className="lg:hidden print:hidden bg-white px-4 pt-3">
          <ul className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-[#f1eee9] p-1">
            {sections.map((s) => (
              <li key={s.href} className="flex flex-auto">
                <Link
                  href={s.href}
                  aria-current={s.href === pathname ? 'page' : undefined}
                  className="flex min-h-[44px] flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2.5 text-[14px] text-[#4a4a4a] -outline-offset-2 active:bg-white/70 aria-[current=page]:bg-white aria-[current=page]:font-bold aria-[current=page]:text-[#282828] aria-[current=page]:shadow-[0_1px_3px_rgba(40,40,40,0.14)]"
                >
                  {s.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

const TRAIL_KEY = 'tcs-trail';

function keptTrail(pathname: string): string[] | null {
  try {
    const load = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const ref = document.referrer ? new URL(document.referrer) : null;
    const type = load?.type === 'reload' || load?.type === 'back_forward' ? load.type : 'navigate';
    const arrival: Arrival = { type, from: ref?.origin === window.location.origin ? ref.pathname : null };
    return resumeTrail(JSON.parse(sessionStorage.getItem(TRAIL_KEY) ?? 'null'), pathname, arrival);
  } catch { return null; }
}

const BAR_BUTTON = 'flex min-h-[44px] min-w-[44px] items-center rounded-lg text-[16px] text-[#248179] active:bg-[#e3f1ef]';

/** Back through the pages opened here; for someone who arrived straight on this page, up to the list it belongs to. */
function BackButton({ previous, pathname }: { previous?: string; pathname: string }) {
  const router = useRouter();
  const side = useSide();
  const parent = parentOf(pathname, side);
  if (previous === undefined) {
    return <Link href={parent.href} aria-label={`Back to ${parent.label}`} className={`${BAR_BUTTON} justify-self-start pr-2`}><ChevronLeft size={24} aria-hidden />{parent.label}</Link>;
  }
  const name = placeName(previous, side);
  return (
    <button type="button" onClick={() => router.back()} aria-label={name === 'Back' ? 'Back' : `Back to ${name}`} className={`${BAR_BUTTON} justify-self-start pr-2`}>
      <ChevronLeft size={24} aria-hidden />{name}
    </button>
  );
}

/** The phone's own share sheet; where there is none, the link is copied and the button says so. */
function ShareButton() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: document.title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); }
      track('page_shared', { path: window.location.pathname });
    } catch { /* closed the share sheet, or copying is blocked */ }
  };

  return (
    <button type="button" onClick={share} aria-label="Share this page" className={`${BAR_BUTTON} justify-self-end justify-center gap-1 text-[14px]`}>
      {copied ? <Check size={20} aria-hidden /> : <Share size={20} aria-hidden />}
      <span role="status" className={copied ? '' : 'sr-only'}>{copied ? 'Copied' : ''}</span>
    </button>
  );
}
