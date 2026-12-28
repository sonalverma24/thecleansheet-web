import { describe, expect, it } from "vitest";
import { extractInciFromTables } from "@/lib/inci-from-page";

/* 2026-12-28: Pilgrim prints each formula as a table, twice (a drawer and a popover). Rows trimmed from the live page. */
const NAMES = ["Aqua (Water)", "Niacinamide", "Caprylic / Capric Triglyceride", "Propanediol", "Oryza Sativa (Rice) Water Extract", "Laminaria Digitata Extract", "Anhydroxylitol , Xylitylglucoside", "Phenoxyethanol", "Perfume"];
const READ = ["Aqua (Water)", "Niacinamide", "Caprylic/Capric Triglyceride", "Propanediol", "Oryza Sativa (Rice) Water Extract", "Laminaria Digitata Extract", "Anhydroxylitol", "Xylitylglucoside", "Phenoxyethanol", "Perfume"];
const table = (names: string[], head = "Ingredient") =>
  `<table><thead><tr><th scope="col">${head}</th><th>Source</th><th>Benefit</th></tr></thead><tbody>${names.map((n) => `<tr>\n<td>${n}</td><td>Natural</td><td>Brightening, Nourishment</td></tr>`).join("")}</tbody></table>`;

describe("a list printed as a table", () => {
  it("reads the ingredient column, and two in one cell as two", () => {
    expect(extractInciFromTables(`<p>Ingredients</p>${table(NAMES)}<p>Ingredients</p>${table(NAMES)}`)?.ingredients).toEqual(READ);
  });
  it.each([
    ["a column that is not ingredients", table(NAMES, "Feature")],
    ["a short table of hero ingredients", table(NAMES.slice(0, 5))],
    ["a table under a key ingredients label", `<h3>Key Ingredients</h3>${table(NAMES)}`],
    ["a table with something else in it", table([...NAMES, "Apply twice a day. Visit www.example.com"])],
    ["two different formulas", table(NAMES) + table([...NAMES, "Glycerin"])],
  ])("refuses %s", (_what, html) => {
    expect(extractInciFromTables(html)).toBeNull();
  });
});
