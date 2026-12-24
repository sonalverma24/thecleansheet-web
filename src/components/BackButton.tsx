"use client";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/* Desktop only: phones have Back in the top bar (MobileHeader). */
export default function BackButton() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.back()}
      className="hidden lg:inline-flex items-center gap-1.5 text-sm text-ink-600 hover:text-ink-700 transition-colors group"
    >
      <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
      Back
    </button>
  );
}
