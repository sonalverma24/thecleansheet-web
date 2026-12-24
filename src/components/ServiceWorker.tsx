"use client";

import { useEffect } from "react";

/* Turns on the offline page (public/sw.js). Not in development, where it would outlive the server. */
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => { /* blocked or unsupported: the site works without it */ });
  }, []);
  return null;
}
