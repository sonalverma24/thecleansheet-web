"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { priceLabel, type PaidGuide } from "@/lib/paid-guides";

type Checkout = { open: () => void };
type RazorpayWindow = Window & { Razorpay?: new (options: Record<string, unknown>) => Checkout };

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadCheckout(): Promise<void> {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = CHECKOUT_SRC;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      reject(new Error("checkout script"));
    };
    document.head.appendChild(s);
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type FbqWindow = Window & { fbq?: (...args: unknown[]) => void };

/* Standard Meta Pixel events for ad optimisation. eventID is the Razorpay order id, so a later
   server-side Conversions API event with the same id is de-duplicated rather than counted twice. */
function pixel(event: "InitiateCheckout" | "Purchase", guide: PaidGuide, orderId: string) {
  try {
    (window as FbqWindow).fbq?.(
      "track",
      event,
      {
        value: guide.amount / 100,
        currency: guide.currency,
        content_ids: [guide.slug],
        content_name: guide.title.replace(/\.$/, ""),
        content_type: "product",
        num_items: 1,
      },
      { eventID: `${event}-${orderId}` },
    );
  } catch {
    /* pixel blocked or not loaded */
  }
}

/* Pay first, no account needed: a visitor who is not signed in gives the email to open the guide with,
   because Razorpay checkout may ask only for a phone number. The server makes the order and decides
   whether it was paid; this button only opens Razorpay and asks the server afterwards. */
/** `available` is false while the site has no Razorpay keys: the button then says so instead of failing. */
export default function BuyGuideButton({ guide, available = true }: { guide: PaidGuide; available?: boolean }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [askEmail, setAskEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"" | "opening" | "confirming">("");
  const [message, setMessage] = useState("");

  function showGuide() {
    router.push(guide.href);
    router.refresh();
  }

  async function confirm(orderId: string) {
    setBusy("confirming");
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`/api/paid-guides/${guide.slug}/confirm`, { method: "POST" }).catch(() => null);
      const state = res?.ok ? await res.json() : null;
      if (state && (state.owned || state.paidAs !== null)) {
        // Only reached from Razorpay's success handler, so this is a new payment the server has confirmed.
        pixel("Purchase", guide, orderId);
        setBusy("");
        showGuide();
        return;
      }
      await wait(2000);
    }
    setBusy("");
    setMessage("Your payment is still being confirmed. Please don’t pay again. Refresh this page in a few minutes and your guide will open.");
  }

  async function buy() {
    setMessage("");
    if (!user && !askEmail) {
      setAskEmail(true);
      return;
    }
    setBusy("opening");
    try {
      const res = await fetch(`/api/paid-guides/${guide.slug}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user ? {} : { email }),
      });
      if (res.status === 400) {
        setBusy("");
        setMessage("Please check your email address.");
        return;
      }
      if (!res.ok) throw new Error(`order ${res.status}`);
      const order = await res.json();
      if (order.owned || order.paidAs !== null) {
        setBusy("");
        showGuide();
        return;
      }
      await loadCheckout();
      const Razorpay = (window as RazorpayWindow).Razorpay;
      if (!Razorpay) throw new Error("checkout missing");
      pixel("InitiateCheckout", guide, order.orderId);
      new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "The Clean Sheet",
        description: guide.title.replace(/\.$/, ""),
        prefill: { email: order.email },
        readonly: { email: Boolean(order.email) },
        theme: { color: "#248179" },
        handler: () => void confirm(order.orderId),
        modal: { ondismiss: () => setBusy("") },
      }).open();
    } catch (e) {
      console.error("[paid-guides]", e);
      setBusy("");
      setMessage("We couldn’t open the payment just now. You have not been charged. Please try again.");
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void buy();
      }}
    >
      {askEmail && !user && (
        <label className="flex flex-col gap-1.5 text-[14px] text-[#262525]">
          Your email, to open the guide after paying
          <input
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="rounded-xl border border-[#248179]/30 focus:border-[#248179] outline-none bg-white px-4 py-3 text-[15px]"
          />
        </label>
      )}
      <button
        type="submit"
        disabled={!available || loading || busy !== ""}
        className="rounded-xl bg-[#248179] hover:bg-[#1d6a63] disabled:opacity-60 text-white text-[15px] px-6 py-3.5 transition-colors"
      >
        {!available ? `Available soon · ${priceLabel(guide)}` : busy === "opening" ? "Opening payment…" : busy === "confirming" ? "Confirming payment…" : askEmail && !user ? `Continue to payment · ${priceLabel(guide)}` : `Buy the guide · ${priceLabel(guide)}`}
      </button>
      <p className="text-[12.5px] leading-[1.5] text-[#8E8B8B]">
        Instant digital access. Downloads are not refundable, see our{" "}
        <Link href="/refund-policy" className="underline underline-offset-2 hover:text-[#248179]">refund policy</Link>.
      </p>
      <p role="status" className="text-[13px] leading-[1.5] text-[#C0392B] empty:hidden">{message}</p>
    </form>
  );
}
