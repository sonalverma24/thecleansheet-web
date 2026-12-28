"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { track } from "@/lib/analytics";
import {
  interpretReviewResponse,
  REVIEW_GATE_SUBTITLE,
  REVIEW_GATE_TITLE,
  LEGACY_REVIEW_RUN_PARAM,
  REVIEW_RUN_PARAM,
  REVIEW_STEPS,
  type ReviewRunError,
} from "@/lib/review-run";
import type { UnratedKind } from "@/lib/unrated-kind";

/* Runs a product review in place, then opens the product's permanent page
   (/analysis/[slug]). Existing reviews come back instantly; a new product takes
   about a minute, during which `phase` is "running" and `stepIdx` advances.
   Running a NEW analysis needs an account, so signed-out people get the sign-in
   modal and come back with ?review=<query>, which this hook runs on arrival. */

export type ReviewRunnerState =
  | { phase: "idle" }
  | { phase: "running"; query: string; stepIdx: number }
  | { phase: "disambig"; query: string; options: { name: string }[] }
  | { phase: "unrated"; unrated: UnratedKind; productName: string; brand: string }
  | { phase: "needs-product"; query: string; brand: string | null; suggestions: { name: string; slug: string }[]; canAnalyse?: true }
  | { phase: "daily-limit" }
  | { phase: "error"; error: ReviewRunError };

export function useReviewRunner({ autoRun = true }: { autoRun?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading: authLoading, openLoginModal } = useAuth();
  const [state, setState] = useState<ReviewRunnerState>({ phase: "idle" });
  // Synchronous guard: two fast triggers (a chip plus the button) must not fire two analyses.
  const inFlight = useRef(false);

  const askToSignIn = useCallback(
    (text: string) => {
      openLoginModal({
        returnPath: `${pathname}?${REVIEW_RUN_PARAM}=${encodeURIComponent(text)}`,
        title: REVIEW_GATE_TITLE,
        subtitle: REVIEW_GATE_SUBTITLE,
      });
    },
    [openLoginModal, pathname],
  );

  const run = useCallback(
    /** `newAnalysis`: the person has said which product they mean, so saved ones that only resemble it are not offered again. */
    async (raw: string, { newAnalysis = false }: { newAnalysis?: boolean } = {}) => {
      const text = raw.trim();
      if (!text || inFlight.current) return;
      if (!user) {
        askToSignIn(text);
        return;
      }
      inFlight.current = true;
      track("review_search_submitted", { query: text });
      setState({ phase: "running", query: text, stepIdx: 0 });
      const ticker = window.setInterval(() => {
        setState((s) => (s.phase === "running" ? { ...s, stepIdx: Math.min(s.stepIdx + 1, REVIEW_STEPS.length - 1) } : s));
      }, 6000);
      let navigating = false;
      try {
        const res = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: text, newAnalysis }),
        });
        const data = await res.json().catch(() => null);
        const outcome = interpretReviewResponse(res.status, data, text);
        if (outcome.kind === "done") {
          navigating = true;
          router.push(`/analysis/${outcome.slug}`);
        } else if (outcome.kind === "auth") {
          setState({ phase: "idle" });
          askToSignIn(text);
        } else if (outcome.kind === "disambig") {
          setState({ phase: "disambig", query: outcome.query, options: outcome.options });
        } else if (outcome.kind === "needs-product") {
          track("review_needs_product", { brand: outcome.brand });
          setState({ phase: "needs-product", query: outcome.query, brand: outcome.brand, suggestions: outcome.suggestions, canAnalyse: outcome.canAnalyse });
        } else if (outcome.kind === "daily-limit") {
          track("analysis_limit_reached");
          setState({ phase: "daily-limit" });
        } else if (outcome.kind === "unrated") {
          setState({ phase: "unrated", unrated: outcome.unrated, productName: outcome.productName, brand: outcome.brand });
        } else {
          setState({ phase: "error", error: outcome.error });
        }
      } catch {
        setState({ phase: "error", error: "fail" });
      } finally {
        window.clearInterval(ticker);
        // Keep the progress showing while the review page loads.
        if (!navigating) inFlight.current = false;
      }
    },
    [user, router, askToSignIn],
  );

  // Arriving with ?analyse=<query> (the sign-in round trip, or an old /review?q= link): run it once auth is known.
  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoRun || authLoading || autoRan.current) return;
    autoRan.current = true;
    const url = new URL(window.location.href);
    const q = url.searchParams.get(REVIEW_RUN_PARAM) ?? url.searchParams.get(LEGACY_REVIEW_RUN_PARAM);
    if (!q?.trim()) return;
    const id = window.setTimeout(() => {
      url.searchParams.delete(REVIEW_RUN_PARAM);
      url.searchParams.delete(LEGACY_REVIEW_RUN_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      void run(q);
    }, 0);
    return () => {
      window.clearTimeout(id);
      autoRan.current = false;
    };
  }, [autoRun, authLoading, run]);

  // A new analysis takes about a minute. If the phone's screen locks meanwhile the request can be cut off, so keep it on until the answer is here.
  const running = state.phase === "running";
  useEffect(() => {
    if (!running || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    navigator.wakeLock.request("screen").then((l) => {
      if (over) void l.release();
      else lock = l;
    }, () => {}); // refused (low battery): the analysis runs all the same
    return () => {
      over = true;
      void lock?.release();
    };
  }, [running]);

  const reset = useCallback(() => setState({ phase: "idle" }), []);

  return { state, run, reset, busy: running };
}
