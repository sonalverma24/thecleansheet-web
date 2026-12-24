/** Whether what was typed is a web address (a product link pasted from a shop) and not a name: the list cannot be searched with it, so it goes straight to the analyser. */
export function isProductLink(text: string): boolean {
  const t = text.trim();
  if (!t || /\s/.test(t)) return false;
  return /^https?:\/\//i.test(t) || /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\/\S+/i.test(t) || /^www\.\S+\.[a-z]{2,}/i.test(t);
}
