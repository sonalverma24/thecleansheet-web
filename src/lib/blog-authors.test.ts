import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { BLOG_POSTS } from "./blog-posts";
import { BLOG_AUTHORS } from "./blog-authors";

describe("blog authors", () => {
  it("every post has an author with a profile and credential", () => {
    const missing = BLOG_POSTS.filter((p) => !p.author?.trim() || !BLOG_AUTHORS[p.author]).map(
      (p) => `${p.slug} → "${p.author}"`,
    );
    expect(missing, "add these authors to src/lib/blog-authors.ts").toEqual([]);
    for (const a of Object.values(BLOG_AUTHORS)) {
      expect(a.role.trim(), a.name).not.toBe("");
      expect(a.credential.trim(), a.name).not.toBe("");
    }
  });

  it("every author photo exists", () => {
    for (const a of Object.values(BLOG_AUTHORS)) {
      if (a.photo) expect(existsSync(path.join(process.cwd(), "public", a.photo)), a.photo).toBe(true);
    }
  });
});
