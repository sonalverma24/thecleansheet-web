import { describe, expect, it } from "vitest";
import { parseOutsideTests } from "@/lib/review-research";
import { outsideTestLines } from "@/lib/pills-page";
import { makeReview } from "@/lib/review.fixtures";

const line = (lab: string, who: string, site: string, result: string) => `- OUTSIDE TEST | ${lab} | ${who} | ${site} | ${result}`;

describe("parseOutsideTests", () => {
  it("keeps a test with its source", () => {
    expect(parseOutsideTests(line("Lab One", "Consumer Group", "www.news.in", "in-vitro, SPF 15."), ["news.in"]))
      .toEqual([{ publisher: "Consumer Group", site: "news.in", lab: "Lab One", result: "in-vitro, SPF 15" }]);
  });

  it.each([
    ["no publisher", line("Lab One", "not found", "news.in", "SPF 15")],
    ["no result", line("Lab One", "Consumer Group", "news.in", "unknown")],
    ["a site the search did not return", line("Lab One", "Consumer Group", "elsewhere.in", "SPF 15")],
    ["a site that only contains a returned one", line("Lab One", "Consumer Group", "fakenews.in", "SPF 15")],
    ["free text instead of the form", "A creator found SPF 15 at a lab."],
    ["the prompt's own example", line("Example Labs, Pune", "Example Consumer Forum", "example.org", "measured 20")],
  ])("drops a test with %s", (_why, text) => {
    expect(parseOutsideTests(text, ["news.in"])).toEqual([]);
  });
});

describe("outsideTestLines", () => {
  it("names the publisher, the lab and the site", () => {
    const review = makeReview({ outsideTests: [{ publisher: "Consumer Group", site: "news.in", lab: "Lab One", result: "in-vitro, SPF 15" }] });
    expect(outsideTestLines(review)).toEqual(["Consumer Group published a test run by Lab One (found on news.in). Reported result: in-vitro, SPF 15."]);
    expect(outsideTestLines(makeReview({}))).toEqual([]);
  });
});
