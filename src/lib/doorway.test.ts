import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { DOORWAY_KEY, doorwayScript } from "./doorway";

/** Runs the exact text sent to the browser, with nothing but a stand-in page around it. */
function visit({ search = "", hash = "", answer = null as string | null, blocked = false, referrer = "" } = {}) {
  const store = new Map<string, string>(answer ? [[DOORWAY_KEY, answer]] : []);
  const on: Record<string, () => void> = {};
  let shown = 0;
  const link = { addEventListener: (_: string, f: () => void) => { on.brand = f; } };
  const door = {
    open: false,
    showModal: () => { shown++; },
    addEventListener: (_: string, f: () => void) => { on.close = f; },
    querySelector: () => link,
  };
  const localStorage = {
    getItem: (k: string) => { if (blocked) throw new Error("blocked"); return store.get(k) ?? null; },
    setItem: (k: string, v: string) => { store.set(k, v); },
  };
  runInNewContext(doorwayScript, { document: { referrer, getElementById: () => door }, window: { location: { search, hash }, localStorage }, URLSearchParams });
  return { shown, on, stored: () => store.get(DOORWAY_KEY) };
}

describe("the brand-or-consumer doorway", () => {
  it("opens on a first visit and remembers a shopper", () => {
    const v = visit();
    expect(v.shown).toBe(1);
    v.on.close();
    expect(v.stored()).toBe("consumer");
  });
  it("remembers a brand", () => {
    const v = visit();
    v.on.brand();
    expect(v.stored()).toBe("brand");
  });
  it("stays shut once answered, for section links, and when storage is blocked", () => {
    expect(visit({ answer: "consumer" }).shown).toBe(0);
    expect(visit({ hash: "#community" }).shown).toBe(0);
    expect(visit({ blocked: true }).shown).toBe(0);
  });
  it("lets visitors from a search engine straight in, and asks everyone else", () => {
    for (const referrer of ["https://www.google.com/", "https://www.google.co.in/", "https://google.com/search?q=x", "android-app://com.google.android.googlequicksearchbox/", "https://www.bing.com/", "https://in.search.yahoo.com/", "https://duckduckgo.com/"]) {
      const v = visit({ referrer });
      expect(v.shown, referrer).toBe(0);
      expect(v.stored(), referrer).toBeUndefined();
    }
    for (const referrer of ["https://www.instagram.com/", "https://mail.google.com/", "https://google.com.example.org/", "https://notgoogle.com/"]) {
      expect(visit({ referrer }).shown, referrer).toBe(1);
    }
    expect(visit({ referrer: "https://www.google.com/", search: "?choose=1" }).shown).toBe(1);
  });
  it("can always be opened with ?choose=1", () => {
    expect(visit({ answer: "brand", search: "?choose=1" }).shown).toBe(1);
  });
});
