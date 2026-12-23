"use client";

import Link from "next/link";
import { useEffect } from "react";

/* Shown inside the site header and footer when a page fails to render (for example the database did not answer). */

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);

  return (
    <section role="alert" className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-12 md:pt-20 pb-20 md:pb-28">
      <p className="text-[10px] md:text-[12px] font-bold tracking-[0.18em] text-[#248179] uppercase">Something went wrong</p>
      <h1 className="mt-4 font-display font-light text-[clamp(38px,4.8vw,62px)] leading-[1.05] tracking-[-0.02em] text-[#282828]">
        This page didn&apos;t load.
      </h1>
      <p className="mt-5 text-[16px] md:text-[18px] leading-[1.6] text-[#4a4a4a] max-w-[520px]">
        The problem is on our side. Trying again often fixes it. If it doesn&apos;t, write to{" "}
        <a href="mailto:hello@thecleansheet.in" className="text-[#248179] underline underline-offset-[3px]">hello@thecleansheet.in</a>
        {error.digest ? ` and quote ${error.digest}` : ""}.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="min-h-[48px] rounded-lg bg-[#248179] hover:bg-[#1d6b64] px-6 text-[15px] font-bold text-white transition-colors">Try again</button>
        <Link href="/" className="inline-flex items-center min-h-[48px] rounded-lg border border-[#282828] px-6 text-[15px] font-bold text-[#282828] hover:border-[#248179] hover:text-[#248179] transition-colors">Go to the home page</Link>
      </div>
    </section>
  );
}
