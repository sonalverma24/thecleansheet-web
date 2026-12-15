"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Download, Lock } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { signInWithGoogle } from "@/lib/google-signin";
import { downloadSkinGuide, isGoogleUser, SKIN_TYPE_GUIDES } from "@/lib/skin-guide-downloads";

/* The skin-type guides in the guide card: one download each once signed in with Google, locked before. */
export default function SkinGuideDownloads({ returnTo }: { returnTo: string }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const unlocked = isGoogleUser(user);

  async function signIn() {
    setBusy("signin");
    setMessage("");
    const { error } = await signInWithGoogle(`${pathname || "/learn"}${returnTo}`);
    if (error) {
      setMessage(error);
      setBusy(null);
    }
  }

  async function download(slug: string, label: string) {
    setBusy(slug);
    setMessage("");
    const res = await downloadSkinGuide(slug, label);
    setBusy(null);
    if (!res.ok) setMessage(res.reason === "error" ? "We couldn’t fetch the guide just now. Please try again." : "Please sign in with Google again to download.");
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-2">
        {SKIN_TYPE_GUIDES.map((g) => (
          <li key={g.slug}>
            {unlocked ? (
              <button
                type="button"
                onClick={() => download(g.slug, g.label)}
                disabled={busy === g.slug}
                className="w-full flex items-center gap-1.5 rounded-xl border border-[rgba(40,40,40,0.12)] hover:border-[#248179] px-2.5 py-2.5 text-[13.5px] sm:text-[14px] text-[#262525] transition-colors disabled:opacity-60"
              >
                <span aria-hidden className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: g.accent }} />
                <span className="flex-1 min-w-0 text-left">{busy === g.slug ? "Preparing…" : g.label}</span>
                <Download size={14} className="text-[#248179] flex-shrink-0" aria-label="Download" />
              </button>
            ) : (
              <a href={`/learn/guides/${g.slug}`} className="w-full flex items-center gap-1.5 rounded-xl border border-[rgba(40,40,40,0.08)] bg-[#FAFAF8] px-2.5 py-2.5 text-[13.5px] sm:text-[14px] text-[#5f5c5c] hover:text-[#262525] transition-colors">
                <span aria-hidden className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: g.accent }} />
                <span className="flex-1 min-w-0">{g.label}</span>
                <Lock size={13} className="text-[#A7A5A5] flex-shrink-0" aria-label="Locked" />
              </a>
            )}
          </li>
        ))}
      </ul>
      {!unlocked && (
        <button
          type="button"
          onClick={signIn}
          disabled={loading || busy === "signin"}
          className="rounded-xl bg-[#248179] hover:bg-[#1d6a63] disabled:opacity-60 text-white text-[15px] px-6 py-3.5 transition-colors"
        >
          {busy === "signin" ? "Opening Google…" : "Sign up free with Google"}
        </button>
      )}
      <p role="status" className="text-[13px] leading-[1.5] text-[#C0392B] empty:hidden">{message}</p>
    </div>
  );
}
