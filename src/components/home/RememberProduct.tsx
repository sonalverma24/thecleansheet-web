"use client";

import { useEffect } from "react";
import { rememberProduct } from "@/lib/recent-products";

/** On an analysis page: keeps the product in this browser, for "Pick up where you left off" on the home page. Draws nothing. */
export default function RememberProduct({ slug, name, brand, image }: { slug: string; name: string; brand: string; image: string | null }) {
  useEffect(() => { rememberProduct({ slug, name, brand, image }); }, [slug, name, brand, image]);
  return null;
}
