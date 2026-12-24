import Link from "next/link";
import BackButton from "@/components/BackButton";

/* The frame shared by the refund and delivery policies: the same look as /terms-of-use and /privacy-policy. */

export const POLICY_EMAIL = "hello@thecleansheet.in";
export const POLICY_PHONE = "+91-9704443566";
export const POLICY_ADDRESS = "Gurugram, India";

const POLICIES = [
  { href: "/terms-of-use", label: "Terms of Use" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/refund-policy", label: "Refunds and Cancellation" },
  { href: "/delivery-policy", label: "Shipping and Delivery" },
  { href: "/contact", label: "Contact" },
];

export default function PolicyPage({ title, updated, current, children }: { title: string; updated: string; current: string; children: React.ReactNode }) {
  return (
    <main className="bg-white min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="mb-6">
          <BackButton />
        </div>

        <div className="mb-12">
          <p className="text-teal-600 text-xs font-normal uppercase tracking-widest mb-3">Legal</p>
          <h1 className="text-4xl font-medium text-ink-950 tracking-tight mb-4">{title}</h1>
          <p className="text-ink-600 text-sm">Last updated: {updated} &nbsp;·&nbsp; Effective: {updated}</p>
        </div>

        <div className="prose prose-sm max-w-none text-ink-700 leading-relaxed space-y-8">
          {children}
          <PolicySection title="Contact">
            <div className="bg-teal-50 border border-teal-100 rounded-2xl p-5 text-sm space-y-1">
              <p className="font-normal text-ink-950">The Clean Sheet™</p>
              <p>Address: {POLICY_ADDRESS}</p>
              <p>Email: <a href={`mailto:${POLICY_EMAIL}`} className="text-teal-600 hover:underline">{POLICY_EMAIL}</a></p>
              <p>Phone: <a href={`tel:${POLICY_PHONE.replace(/-/g, "")}`} className="text-teal-600 hover:underline">{POLICY_PHONE}</a></p>
            </div>
          </PolicySection>
        </div>

        <div className="mt-16 pt-8 border-t border-ink-100 flex flex-col sm:flex-row sm:flex-wrap gap-6 sm:gap-4 text-sm text-ink-600">
          {POLICIES.filter((p) => p.href !== current).map((p) => (
            <Link key={p.href} href={p.href} className="tap hover:text-teal-600 transition-colors">{p.label}</Link>
          ))}
        </div>
      </div>
    </main>
  );
}

export function PolicySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-medium text-ink-950 mb-3">{title}</h2>
      {children}
    </section>
  );
}
