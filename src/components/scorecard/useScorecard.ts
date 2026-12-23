"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { track } from "@/lib/analytics";
import { forget, keep, kept, postJson, type Answers, type EmailState, type Pending } from "./client";

/* The path both scorecards follow: start, questions, sign in, result. Someone already signed in goes
   straight from the last question to the result.

   Finished answers are kept in this browser and held on the server, because an email sign-in link often
   opens in a different browser from the one the questions were answered in. The address then carries only
   the held copy's id, and it is removed as soon as the page has read it.

   Analytics gets the question number only, never an answer, a score or an email. */

export type Step = "start" | "questions" | "gate" | "working" | "result";
export interface Done { answers: Answers; lead: Record<string, unknown>; to: string; id: string | null; previous: { overall: number; at: string } | null }

export function useScorecard<L extends object>({ audience, path, event, count }: {
  audience: "brand" | "shopper"; path: string; event: string;
  /** How many questions there are, given the answers so far. */
  count: (a: Answers) => number;
}) {
  const { user, loading, openLoginModal, closeLoginModal } = useAuth();
  const [step, setStep] = useState<Step>("start");
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [lead, setLead] = useState<L | null>(null);
  const [pending, setPending] = useState<Pending<L> | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [email, setEmail] = useState<EmailState>("sending");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const resumed = useRef(false);
  const sending = useRef(false);

  // Each new screen starts at its heading, for the eye and for a screen reader.
  useEffect(() => {
    if (step === "start" || step === "working") return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, index]);

  const complete = useCallback(async (p: { id: string | null; answers?: Answers; lead?: L }) => {
    if (sending.current) return;
    sending.current = true;
    setStep("working");
    const show = (d: Done, state: EmailState) => {
      forget(audience);
      setPending(null);
      setDone(d);
      setEmail(state);
      setStep("result");
      track(`${event}_complete`);
    };
    // With the answers in hand, a server fault never costs them their score.
    const local = p.answers && { answers: p.answers, lead: (p.lead ?? {}) as Record<string, unknown>, to: "", id: null, previous: null };
    try {
      const { ok, status, data } = await postJson(`${audience}/complete`, p);
      if (ok) show({ previous: null, lead: {}, ...data }, data.emailed ? "sent" : "failed");
      else if (status === 401 && local) setStep("gate");
      else if (local) show(local, "failed");
      else { setError("We couldn’t find your answers, so please answer again. You’re signed in, so your score will show straight away."); setStep("start"); }
    } catch {
      if (local) show(local, "failed");
      else { setError("We couldn’t load your score. Check your connection and reload this page."); setStep("start"); }
    } finally {
      sending.current = false;
    }
  }, [audience, event]);

  // Coming back from signing in, or returning to answers that were never signed in for.
  useEffect(() => {
    if (loading || resumed.current) return;
    resumed.current = true;
    const url = new URL(window.location.href);
    const heldId = url.searchParams.get("continue");
    if (heldId) {
      url.searchParams.delete("continue");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
    }
    const mine = kept<L>(audience);
    // A link opened in another browser carries an id this one has no answers for.
    const p = mine && (!heldId || mine.id === heldId) ? mine : null;
    if (user && (p || heldId)) void complete(p ?? { id: heldId });
    else if (p) { setPending(p); setStep("gate"); }
  }, [loading, user, audience, complete]);

  // Signed in from another tab while this one was waiting.
  useEffect(() => {
    if (step !== "gate" || !user || !pending) return;
    closeLoginModal();
    void complete(pending);
  }, [step, user, pending, complete, closeLoginModal]);

  async function finish(all: Answers) {
    const p: Pending<L> = { id: null, answers: all, lead: lead as L, at: Date.now() };
    keep(audience, p);
    if (user) return complete(p);
    setStep("working");
    try {
      const { ok, data } = await postJson(`${audience}/draft`, { lead, answers: all });
      if (ok) p.id = data.id;
    } catch {}
    keep(audience, p);
    setPending(p);
    setStep("gate");
    track(`${event}_signin_shown`);
  }

  function restart() {
    forget(audience);
    setAnswers({}); setIndex(0); setPending(null); setDone(null); setError(""); setStep("start");
    window.scrollTo({ top: 0 });
  }

  return {
    step, index, answers, done, email, error, user, heading, restart,
    begin(details: L) {
      setLead(details); setAnswers({}); setIndex(0); setError(""); setStep("questions");
      track(`${event}_start`);
    },
    choose(id: string, value: string) {
      const all = { ...answers, [id]: value };
      setAnswers(all);
      track(`${event}_question`, { number: index + 1 });
      if (index + 1 < count(all)) setIndex(index + 1);
      else void finish(all);
    },
    /** Show a result this person already has, without saving or emailing it again. */
    reopen(d: Done) { setDone(d); setEmail("earlier"); setStep("result"); },
    back: () => setIndex((i) => i - 1),
    signIn() {
      track("signin_prompted", { reason: event });
      openLoginModal({
        returnPath: pending?.id ? `${path}?continue=${pending.id}` : path,
        title: "Sign in to see your score",
        subtitle: "New here? This creates your free account.",
      });
    },
  };
}
