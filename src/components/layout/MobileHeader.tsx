'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { SIDES, currentItem, type Side } from '@/lib/audience';
import { useSide } from '@/lib/use-side';
import { MENUS, scrollTopIfSamePage } from './nav-menus';

/* Phone and tablet header: a sticky 64px bar (logo, name, one-line tagline, hamburger) and a
   drawer under it with the pages of the side you are on, one tap to the other side (the strip
   with the switch has scrolled away by then), and one green Log in button (Sign out once
   signed in). */

export default function MobileHeader() {
  const pathname = usePathname();
  const { user, loading, signOut, openLoginModal } = useAuth();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const side = useSide();
  const other: Side = side === 'brand' ? 'consumer' : 'brand';
  const items = MENUS[side];
  const current = currentItem(pathname ?? '/', items);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  const login = () => {
    close();
    openLoginModal({
      returnPath: pathname,
      title: 'Sign in to your account',
      subtitle: 'Save products, compare formulations, build routines, and share feedback.',
    });
  };

  return (
    <div className="lg:hidden sticky top-0 z-50 bg-white border-b border-[#e5dfd6] pt-safe">
      <div className="flex items-center gap-2.5 h-16 px-4">
        <Link href={SIDES[side].home} onClick={close} aria-label="The Clean Sheet home" className="flex items-center gap-2.5 flex-1 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-144.webp" alt="" width={38} height={38} className="w-[38px] h-[38px] rounded-full flex-none" />
          <span className="flex flex-col gap-0.5 min-w-0">
            <span className="font-display font-light text-[19px] leading-none tracking-[-0.01em] text-[#282828] whitespace-nowrap">The Clean Sheet</span>
            <span className="text-[8px] font-bold uppercase tracking-[0.14em] text-[#248179] whitespace-nowrap">Independent standard &amp; verification</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
          className="flex-none w-11 h-11 border border-[#e5dfd6] rounded-lg bg-white flex items-center justify-center text-[#282828]"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <>
          <div aria-hidden onClick={close} className="absolute left-0 right-0 top-full h-[100dvh] bg-black/30" />
          <nav
            aria-label="Menu"
            className="absolute left-0 right-0 top-full bg-white border-b border-[#e5dfd6] shadow-[0_2px_4px_rgba(40,40,40,0.08),0_18px_40px_rgba(40,40,40,0.10)] px-4 pt-2 pb-5 flex flex-col max-h-[calc(100dvh-4rem)] overflow-y-auto"
          >
            <p className="pt-3 text-[14px] text-[#4a4a4a]">{SIDES[side].label}</p>
            <ul>
              {items.map((it) => (
                <li key={it.href} className="border-b border-[#e5dfd6]">
                  <Link
                    href={it.href}
                    aria-current={it === current ? 'page' : undefined}
                    onClick={() => { scrollTopIfSamePage(it.href); close(); }}
                    className="flex min-h-[52px] items-center font-display font-light text-[24px] text-[#282828] active:bg-[#e3f1ef] aria-[current=page]:text-[#248179]"
                  >
                    {it.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={SIDES[other].home} onClick={close} className="mt-3 flex min-h-[48px] items-center justify-between text-[16px] font-bold text-[#282828] active:bg-[#e3f1ef]">
              Switch to {other === 'brand' ? 'brands' : 'consumers'}
              <ArrowRight size={18} aria-hidden className="text-[#248179]" />
            </Link>
            {!loading && (
              <button
                type="button"
                onClick={user ? () => { close(); void signOut(); } : login}
                className="mt-3 flex-none h-[52px] rounded-lg bg-[#248179] active:scale-[0.98] text-white text-[16px] font-bold transition-transform"
              >
                {user ? 'Sign out' : 'Log in'}
              </button>
            )}
          </nav>
        </>
      )}
    </div>
  );
}
