'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/AuthProvider';
import MobileHeader from '@/components/layout/MobileHeader';
import SideSwitch from '@/components/layout/SideSwitch';
import { MENUS, scrollTopIfSamePage } from '@/components/layout/nav-menus';
import { SIDES, currentItem } from '@/lib/audience';
import { useSide } from '@/lib/use-side';

/* Site header: a dark strip with the switch between the two sides (For consumers, For brands),
   then a white sticky bar with only that side's pages and one green Log in button. Below 1024px
   the bar is a hamburger drawer with the same pages (MobileHeader). The free skin guide link in
   the strip is for shoppers, so brands do not see it. The logo goes to the start of the side you
   are on. Verify and About live in the footer. */

export function Navigation() {
  const pathname = usePathname();
  const { user, loading, signOut, openLoginModal } = useAuth();
  const side = useSide();

  if (pathname?.startsWith('/app')) {
    return null;
  }

  const items = MENUS[side];
  const current = currentItem(pathname ?? '/', items);
  const login = () =>
    openLoginModal({
      returnPath: pathname,
      title: 'Sign in to your account',
      subtitle: 'Save products, compare formulations, build routines, and share feedback.',
    });

  return (
    <>
      {/* First Tab stop: jump past the banner and the menus. SiteChrome puts the id on <main>. */}
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[300] focus:rounded-lg focus:bg-[#248179] focus:px-4 focus:py-3 focus:text-[14px] focus:font-bold focus:text-white">
        Skip to content
      </a>

      <div className="bg-[#282828] text-white">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-8 xl:px-12 min-h-[44px] flex items-center justify-between gap-3">
          <SideSwitch side={side} />
          {side === 'consumer' && (
            <Link href="/education#guides" className="max-[359px]:hidden inline-flex min-h-[44px] items-center text-[14px] text-white whitespace-nowrap underline underline-offset-4 decoration-1 hover:decoration-2">
              <span className="sm:hidden">Free guide</span>
              <span className="hidden sm:inline">Free guide for your skin type</span>
            </Link>
          )}
        </div>
      </div>

      {/* Desktop header */}
      <header className="hidden lg:block sticky top-0 z-50 bg-white border-b border-[#e5dfd6]">
        <div className="max-w-[1200px] mx-auto px-8 xl:px-12 py-4 flex items-center gap-4 xl:gap-6">
          <Link href={SIDES[side].home} className="flex items-center gap-3 flex-none" aria-label="The Clean Sheet home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-144.webp" alt="" width={48} height={48} className="w-12 h-12 rounded-full" />
            <span className="flex flex-col gap-0.5">
              <span className="font-display font-light text-[22px] leading-none tracking-[-0.01em] text-[#282828] whitespace-nowrap">
                The Clean Sheet
              </span>
              <span className="hidden xl:block text-[10px] font-normal uppercase tracking-[0.14em] text-[#248179] whitespace-nowrap">
                Independent standard &amp; verification
              </span>
            </span>
          </Link>

          <nav aria-label="Main" className="ml-auto">
            <ul key={side} className="side-menu flex items-center gap-[clamp(14px,1.55vw,22px)] text-[14px] whitespace-nowrap">
              {items.map((it) => (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    aria-current={it === current ? 'page' : undefined}
                    onClick={() => scrollTopIfSamePage(it.href)}
                    className="inline-flex min-h-[44px] items-center text-[#282828] underline-offset-[8px] decoration-2 hover:text-[#248179] aria-[current=page]:font-bold aria-[current=page]:text-[#248179] aria-[current=page]:underline"
                  >
                    {it.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* The one green button: Log in (Sign out once signed in). Nothing else lives here. */}
          {!loading && (
            <button
              type="button"
              onClick={user ? () => signOut() : login}
              title={user?.email ?? undefined}
              className="flex-none inline-flex items-center bg-[#248179] hover:bg-[#1d6b64] active:scale-[0.98] text-white rounded-lg px-[22px] py-[11px] text-[14px] font-bold whitespace-nowrap transition-[background-color,transform]"
            >
              {user ? 'Sign out' : 'Log in'}
            </button>
          )}
        </div>
      </header>

      <MobileHeader />
    </>
  );
}
