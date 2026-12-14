/* The sign-in gate on the product list (/brands).

   Looking at the list, searching, sorting, filtering and comparing are open to everyone. Only
   opening a product needs a signed-in visitor. This file
   holds the two plain facts the gate needs, so they can be tested without a browser: what to do
   with a click, given what is known about the visitor, and the words the sign-in popup uses for
   each thing they tried. The hook that applies them is `useSignInGate`. */

/** What the visitor was trying to do when the popup came up. */
export type GateReason = "open-product";

/**
 * `allow`: signed in, carry on. `prompt`: not signed in, show the popup.
 * `wait`: the sign-in state has not been read yet, so decide once it has (a signed-in visitor
 * must never be asked to sign in, and a signed-out one must not slip through on a fast click).
 */
export type GateDecision = "allow" | "prompt" | "wait";

export function decideGate(auth: { user: object | null; loading: boolean }): GateDecision {
  if (auth.loading) return "wait";
  return auth.user ? "allow" : "prompt";
}

/** Popup words per reason. They say what the visitor tried and that looking around stays open; "analysis", never "review". */
export const GATE_COPY: Record<GateReason, { title: string; subtitle: string }> = {
  "open-product": {
    title: "Sign in to open this analysis",
    subtitle: "Browsing the list is open to everyone. Sign in to read a product's full analysis.",
  },
};
