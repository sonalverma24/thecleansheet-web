import type { MetadataRoute } from "next";

/* What a phone uses when someone adds the site to their Home Screen: it opens full screen with our
   icon. start_url is tagged so those opens can be counted; `id` keeps the app the same if the tag changes. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "The Clean Sheet",
    short_name: "Clean Sheet",
    description: "Check a skincare product's claims and ingredients against the evidence before you buy.",
    start_url: "/?utm_source=homescreen&utm_medium=app",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "en-IN",
    categories: ["beauty", "health", "shopping"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Products", url: "/products" },
      { name: "Compare", url: "/compare" },
    ],
  };
}
