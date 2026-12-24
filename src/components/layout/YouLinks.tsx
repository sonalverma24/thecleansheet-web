'use client';

import Link from 'next/link';
import { ArrowRightLeft, ChevronRight, Gauge, Mail, type LucideIcon } from 'lucide-react';
import { COMMUNITY, WhatsAppIcon } from '@/components/WhatsAppBubble';
import { FOOTER_LINKS, linkKey, slug } from '@/components/footer-links';
import { T } from '@/components/site-copy/SiteCopy';
import { SIDES, type Side } from '@/lib/audience';
import { useSide } from '@/lib/use-side';

/* The rest of the You tab, signed in or not: the other side of the site, the WhatsApp community, and
   everything the desktop footer holds. Phones and tablets only; desktop has the footer itself. */

const ROW = 'flex min-h-[52px] items-center gap-3 px-4 text-[16px] text-[#282828] active:bg-[#e3f1ef]';
const GROUP = 'divide-y divide-[#e5dfd6] overflow-hidden rounded-2xl border border-[#e5dfd6] bg-white';

function Row({ href, icon: Icon, children }: { href: string; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <Link href={href} className={ROW}>
      {Icon && <Icon size={19} strokeWidth={1.7} aria-hidden className="flex-none text-[#248179]" />}
      <span className="flex-1">{children}</span>
      <ChevronRight size={18} aria-hidden className="flex-none text-[#6f6a66]" />
    </Link>
  );
}

export default function YouLinks() {
  const side = useSide();
  const other: Side = side === 'brand' ? 'consumer' : 'brand';
  const community = COMMUNITY[side];

  return (
    <div className="lg:hidden bg-[#f7f6f6] px-4 pb-10 pt-6">
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <div className={GROUP}>
          <Row href={SIDES[other].home} icon={ArrowRightLeft}>Switch to {other === 'brand' ? 'brands' : 'consumers'}</Row>
          {side === 'consumer' && <Row href="/shelf-score" icon={Gauge}>Smart Shelf Score</Row>}
          <a href={community.link} target="_blank" rel="noopener noreferrer" className={ROW}>
            <WhatsAppIcon size={19} className="flex-none text-[#128C7E]" />
            <span className="flex-1 py-2.5 leading-snug">{community.title}</span>
            <ChevronRight size={18} aria-hidden className="flex-none text-[#6f6a66]" />
          </a>
        </div>

        {Object.entries(FOOTER_LINKS[side]).map(([category, items]) => (
          <section key={category}>
            <h2 className="mb-2 px-1 font-sans text-[14px] font-bold tracking-normal text-[#4a4a4a]">
              <T k={`footer.heading.${slug(category)}`}>{category}</T>
            </h2>
            <div className={GROUP}>
              {items.filter((l) => l.href !== SIDES[other].home).map((l) => (
                <Row key={l.href} href={l.href}><T k={linkKey(l)}>{l.label}</T></Row>
              ))}
            </div>
          </section>
        ))}

        <div className={GROUP}>
          <a href="mailto:hello@thecleansheet.in" className={ROW}>
            <Mail size={19} strokeWidth={1.7} aria-hidden className="flex-none text-[#248179]" />hello@thecleansheet.in
          </a>
          <a href="https://www.instagram.com/thecleansheet.in" target="_blank" rel="noopener noreferrer" className={ROW}>Instagram</a>
          <a href="https://www.youtube.com/@thecleansheetindia" target="_blank" rel="noopener noreferrer" className={ROW}>YouTube</a>
        </div>

        <div className="px-1 text-[13px] leading-relaxed text-[#4a4a4a]">
          <p><T k="footer.disclaimer">Private certification framework. The Clean Sheet is an independent private certification designed in alignment with ISO/IEC 17065 and ISO/IEC 17067. The certification framework is independently validated with industry experts.</T></p>
          <p className="mt-3">© {new Date().getFullYear()} The Clean Sheet™, Gurugram, India. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
