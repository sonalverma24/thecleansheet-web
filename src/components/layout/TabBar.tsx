'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { BadgeCheck, BookOpen, Building2, Gauge, GitCompare, Home, LayoutGrid, ScrollText, User, type LucideIcon } from 'lucide-react';
import { TABS, hasTabBar, tabOf, type TabId } from '@/lib/app-shell';
import { useSide } from '@/lib/use-side';
import { scrollTopIfSamePage } from './nav-menus';

/* The phone and tablet tab bar: five places, always in reach of a thumb. The tab you press lights
   up at once, before its page has loaded; pressing the tab you are on goes back to its top.
   globals.css reserves its height (--tab-h) wherever it is drawn. */

const ICONS: Record<TabId, LucideIcon> = {
  home: Home, products: LayoutGrid, compare: GitCompare, learn: BookOpen,
  certification: BadgeCheck, readiness: Gauge, standard: ScrollText, directory: Building2, you: User,
};

export default function TabBar() {
  const pathname = usePathname() ?? '/';
  const side = useSide();
  const [going, setGoing] = useState<{ to: TabId; from: string } | null>(null);
  if (going && going.from !== pathname) setGoing(null); // arrived
  if (!hasTabBar(pathname)) return null;
  const current = tabOf(pathname, side);
  const lit = going?.to ?? current;

  return (
    <nav aria-label="Tabs" data-tab-bar className="lg:hidden print:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#e5dfd6] bg-white pb-safe">
      <ul className="mx-auto flex h-14 max-w-[560px] px-1">
        {TABS[side].map((t) => {
          const Icon = ICONS[t.id];
          return (
            <li key={t.id} className="flex flex-auto">
              <Link
                href={t.href}
                aria-current={t.id === current ? 'page' : undefined}
                data-lit={t.id === lit}
                onClick={() => scrollTopIfSamePage(t.href)}
                onNavigate={() => { if (t.href !== pathname) setGoing({ to: t.id, from: pathname }); }}
                className="group flex min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[12px] leading-none text-[#4a4a4a] -outline-offset-2 transition-transform duration-150 active:scale-95 data-[lit=true]:font-bold data-[lit=true]:text-[#248179] motion-reduce:transition-none"
              >
                <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 group-data-[lit=true]:bg-[#e3f1ef]">
                  <Icon size={21} strokeWidth={t.id === lit ? 2.2 : 1.7} aria-hidden />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
