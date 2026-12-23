/* The brand-or-consumer doorway on the home page: when it shows, and the script that opens it.

   It shows once per browser. The answer is kept in localStorage, so a returning visitor goes
   straight to the page. It stays shut for visitors from a search engine (owner decision,
   2026-12-23: Google can rank a page lower when a full-screen pop-up greets them), for links to a
   section (/#community), and when storage is blocked, because it could then never remember the
   answer. /?choose=1 always opens it.

   Both doors work before the page's scripts have loaded: the shopper's is a form button that
   closes the dialog, the brand's is a link. React only adds the parting animation. */

export const DOORWAY_ID = "tcs-doorway";
export const DOORWAY_KEY = "tcs-audience";

/** Runs in the browser, both from the inline script and after a client-side visit. Self-contained: it is sent as text. */
export function openDoorway(id: string, key: string): void {
  try {
    const door = document.getElementById(id) as HTMLDialogElement | null;
    if (!door || door.open || !door.showModal) return;
    const asked = new URLSearchParams(window.location.search).has("choose");
    // The site the visitor came from: https://www.google.co.in/, or android-app://com.google.android… from the Google app.
    const from = (document.referrer.split("/")[2] ?? "").toLowerCase();
    const fromSearch = /^((www|m)\.)?google\.([a-z]{2,3}|com?\.[a-z]{2})$|^com\.google\.android\.googlequicksearchbox$|(^|\.)(bing|duckduckgo|ecosia)\.(com|org)$|^search\.(yahoo|brave)\.com$|\.search\.yahoo\.com$/.test(from);
    if (!asked && (fromSearch || window.location.hash || window.localStorage.getItem(key))) return;
    const remember = (audience: string) => {
      try {
        window.localStorage.setItem(key, audience);
      } catch {
        /* not remembered; nothing else depends on it */
      }
    };
    door.addEventListener("close", () => remember("consumer"), { once: true });
    door.querySelector("a")?.addEventListener("click", () => remember("brand"));
    door.showModal();
  } catch {
    /* storage blocked: go straight to the page */
  }
}

/** Placed right after the dialog, so it opens before the page is first painted. */
export const doorwayScript = `(${openDoorway.toString()})(${JSON.stringify(DOORWAY_ID)},${JSON.stringify(DOORWAY_KEY)})`;
