import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OutsideTests } from "./PillsPage";

describe("tests published by others, in the Claim check", () => {
  it("shows each line and says it is unverified, and shows nothing when there is none", () => {
    const html = renderToStaticMarkup(<OutsideTests lines={["Consumer Group published a test (found on news.in). Reported result: SPF 15."]} />);
    expect(html).toContain("Consumer Group published a test (found on news.in)");
    expect(html).toContain("We have not verified these tests, and they do not change our rating.");
    expect(renderToStaticMarkup(<OutsideTests lines={[]} />)).toBe("");
  });
});
