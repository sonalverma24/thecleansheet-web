import { describe, expect, it } from "vitest";
import { QUIET_DAYS, installWay, shouldOffer } from "./install-prompt";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

describe("installWay", () => {
  it("uses the browser's own dialog on Android, and only when it gives one", () => {
    expect(installWay(ANDROID, true)).toBe("button");
    expect(installWay(ANDROID, false)).toBeNull();
  });
  it("shows the steps on an iPhone", () => expect(installWay(IPHONE, false)).toBe("steps"));
  it("offers nothing on a computer", () => expect(installWay(MAC, true)).toBeNull());
  it("offers nothing inside another app, which cannot add a site", () => {
    expect(installWay(`${IPHONE} Instagram 400.0.0`, false)).toBeNull();
    expect(installWay(`${ANDROID} [FB_IAB/FB4A;FBAV/500.0]`, true)).toBeNull();
  });
});

describe("shouldOffer", () => {
  const now = 1_800_000_000_000;
  const day = 86_400_000;
  const base = { path: "/analysis/a-cream", products: 2, closedAt: "", standalone: false, now };

  it("waits for the second product", () => {
    expect(shouldOffer({ ...base, products: 1 })).toBe(false);
    expect(shouldOffer(base)).toBe(true);
    expect(shouldOffer({ ...base, products: 4 })).toBe(true);
  });
  it("shows on product pages only", () => expect(shouldOffer({ ...base, path: "/products" })).toBe(false));
  it("never shows inside the installed app", () => expect(shouldOffer({ ...base, standalone: true })).toBe(false));
  it("stays away after being closed, then may return", () => {
    expect(shouldOffer({ ...base, closedAt: String(now - day) })).toBe(false);
    expect(shouldOffer({ ...base, closedAt: String(now - (QUIET_DAYS + 1) * day) })).toBe(true);
    expect(shouldOffer({ ...base, closedAt: "rubbish" })).toBe(true);
  });
});
