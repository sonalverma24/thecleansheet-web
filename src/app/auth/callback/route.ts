import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-next-path";
import { parseSubscriber, recordSubscriber } from "@/lib/subscribers";

/* Two ways in:
   - `code`: Google sign-in, which starts and ends in one browser. It needs a secret that browser stored.
   - `token_hash`: the link in a sign-in email. It needs nothing stored, so it works in whichever browser or
     mail app the person opens it. The Supabase email templates ("Confirm signup" and "Magic Link") must link to
     {{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email
     which is why every emailRedirectTo in this site already carries a `?next=`. */
const EMAIL_LINK_TYPES: readonly EmailOtpType[] = ["email", "signup", "magiclink"];

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // A path on this site only: `next` comes from the address, so it is checked before it is used.
  const next = safeNextPath(searchParams.get("next"), origin);
  const openReview = searchParams.get("openReview");
  const subscribe = searchParams.get("subscribe") === "true";

  const tokenHash = searchParams.get("token_hash");
  const type = EMAIL_LINK_TYPES.find((t) => t === searchParams.get("type"));

  if (code || (tokenHash && type)) {
    const supabase = await createClient();
    const { error } = tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : await supabase.auth.exchangeCodeForSession(code!);
    if (error) {
      console.error("[auth/callback] sign-in failed", error.code ?? error.name, error.message);
    } else {
      if (subscribe) {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          const subscriber = parseSubscriber(
            user?.email,
            user?.app_metadata?.provider === "google" ? "Google sign-in" : "Email sign-in",
          );
          if (subscriber) await recordSubscriber(subscriber);
        } catch (err) {
          console.error("[auth/callback] subscribe", err);
        }
      }
      // Append openReview flag so the product page can auto-open the review form
      const destination = openReview
        ? `${next}${next.includes("?") ? "&" : "?"}openReview=true`
        : next;
      return NextResponse.redirect(`${origin}${destination}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth/error`);
}
