"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import type { PaidGuide } from "@/lib/paid-guides";

/* Sign in to open a guide bought with this email. Comes back to the guide page afterwards. */
export default function GuideSignIn({ guide, email, label, className }: { guide: PaidGuide; email?: string; label: string; className?: string }) {
  const { openLoginModal } = useAuth();
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        openLoginModal({
          returnPath: guide.href,
          title: "Sign in to open your guide",
          subtitle: email ? `Use ${email}, the email you paid with.` : "Use the email you paid with.",
        })
      }
    >
      {label}
    </button>
  );
}
