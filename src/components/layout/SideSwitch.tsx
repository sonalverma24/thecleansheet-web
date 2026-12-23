'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { SIDES, type Side } from '@/lib/audience';
import css from './side-switch.module.css';

/* The switch between the two sides, in the strip above the header. Both names always show and the
   current one is filled, so it says where you are as well as where you can go. The fill slides to
   the side you chose at once, before that page has loaded. */

const ORDER: Side[] = ['consumer', 'brand'];

export default function SideSwitch({ side }: { side: Side }) {
  const pathname = usePathname();
  const [going, setGoing] = useState<{ to: Side; from: string | null } | null>(null);
  if (going && going.from !== pathname) setGoing(null); // arrived
  const shown = going?.to ?? side;

  return (
    <nav aria-label="Choose your side of the site" className={css.switch} data-side={shown}>
      {ORDER.map((s) => (
        <Link
          key={s}
          href={SIDES[s].home}
          aria-current={s === side ? 'true' : undefined}
          data-on={s === shown}
          onNavigate={() => { if (s !== side) setGoing({ to: s, from: pathname }); }}
          className={css.side}
        >
          {SIDES[s].label}
        </Link>
      ))}
    </nav>
  );
}
