"use client";

/* What a signed-out visitor sees at /compare?items=…: their products, and one button to sign in. The server leaves the comparison itself out of the
   page (src/app/compare/page.tsx), so there is nothing hidden here to find. Once they are in, the page asks the server again and the result shows. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useSignInGate } from "@/components/auth/useSignInGate";

export default function SignInToCompare({ type, names }: { type: string; names: string[] }) {
  const { user, closeLoginModal } = useAuth();
  const { guard } = useSignInGate();
  const router = useRouter();
  const asked = useRef(false);

  // Signed in from another tab, or an email link: show the result without a reload. Once only, so a session the server refuses cannot loop.
  useEffect(() => {
    if (!user || asked.current) return;
    asked.current = true;
    closeLoginModal();
    router.refresh();
  }, [user, closeLoginModal, router]);

  return (
    <div className="min-h-[60vh] bg-white">
      <div className="mx-auto max-w-[720px] px-5 pb-20 pt-10 sm:px-8 md:pt-14">
        <h1 className="font-display text-[clamp(36px,5vw,56px)] font-light leading-[1.04] tracking-[-0.03em] text-ink-950 [text-wrap:balance]">Sign in to see <span className="text-teal-600">your comparison.</span></h1>
        <p className="mt-4 text-[17px] leading-[1.6] text-ink-700">{type}, side by side. It’s free, and your products stay picked.</p>
        <ul className="mt-6 divide-y divide-ink-200 border-y border-ink-200">
          {names.map((n) => <li key={n} className="py-3 text-[16px] font-bold leading-[1.4] text-ink-950">{n}</li>)}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => guard("compare", () => router.refresh())} className="inline-flex min-h-[48px] items-center rounded-lg bg-teal-600 px-6 text-[16px] font-bold text-white transition-colors hover:bg-teal-700">Sign in to compare</button>
          <Link href="/compare" className="inline-flex min-h-[44px] items-center text-[16px] font-bold text-teal-700 underline decoration-1 underline-offset-4 hover:decoration-2">Choose other products</Link>
        </div>
      </div>
    </div>
  );
}
