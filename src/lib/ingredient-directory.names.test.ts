import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => { throw new Error("no database in tests"); } }));

import { unknownIngredients } from "./ingredient-directory";

describe("unknownIngredients", () => {
  it("drops a shop page's own button text, so a known ingredient is not added twice", async () => {
    expect(await unknownIngredients(["1,2-Hexanediol Show more Customer", "CI 77492 Show more Customer"])).toEqual([]);
  });
  it("keeps the ingredient when it is new", async () => {
    expect(await unknownIngredients(["Zzyxium Extract Show more Customer", "Zzyxium Oil Read more Why it\u2019s essential"])).toEqual(["Zzyxium Extract", "Zzyxium Oil"]);
  });
});
