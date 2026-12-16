"use client";

import { useEffect } from "react";
import { reportPurchase } from "@/lib/guide-pixel";
import type { PaidGuide } from "@/lib/paid-guides";

/** Shown when the visitor has bought the guide. If this browser checked out an order whose Purchase
    was never sent (see guide-pixel.ts), sends it now. The pixel loads late, so it waits up to 15 seconds. */
export default function PurchasePixel({ guide }: { guide: PaidGuide }) {
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (reportPurchase(guide) || tries >= 30) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [guide]);
  return null;
}
