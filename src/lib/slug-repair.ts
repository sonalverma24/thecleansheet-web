/** Older review slugs sometimes repeated the brand at the start ("simple-simple-kind-to-skin-refreshing-facial-wash",
    "beauty-of-joseon-beauty-of-joseon-aqua-fresh-sunscreen"). Returns the slug with the repeated leading run (1 to 4 words)
    removed once, or null when the slug does not start with a repeat. */
export function collapseDoubledPrefix(slug: string): string | null {
  const parts = slug.split("-").filter(Boolean);
  for (let k = 4; k >= 1; k--) {
    if (parts.length <= 2 * k) continue;
    const a = parts.slice(0, k).join("-");
    const b = parts.slice(k, 2 * k).join("-");
    if (a === b) return parts.slice(k).join("-");
  }
  return null;
}
