'use client';

import { usePathname } from 'next/navigation';
import { Navigation } from '@/components/layout/Navigation';
import TabBar from '@/components/layout/TabBar';
import Footer from '@/components/Footer';
import WhatsAppBubble from '@/components/WhatsAppBubble';
import FormModal from '@/components/FormModal';
import InstallPrompt from '@/components/InstallPrompt';

/* Wraps page content with the site's global chrome. Desktop has the header, footer and WhatsApp
   bubble; below 1024px it is an app shell: a slim top bar, the tab bar, and no footer (its links,
   and the WhatsApp community, are in the You tab).
   On standalone routes (e.g. private client previews under /preview/*) the
   chrome is suppressed so the page renders clean, without Clean Sheet
   branding. */
export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const standalone = pathname?.startsWith('/preview/') ?? false;

  if (standalone) {
    return <main className="flex-1">{children}</main>;
  }

  return (
    <>
      <Navigation />
      <main id="main" tabIndex={-1} className="flex-1 outline-none pb-[var(--tab-h)]">{children}</main>
      <Footer />
      <WhatsAppBubble />
      <TabBar />
      <InstallPrompt />
      <FormModal />
    </>
  );
}
