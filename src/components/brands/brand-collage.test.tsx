import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import BrandCollage, { collageImages } from "./BrandCollage";

const product = (slug: string, image = "") => ({ slug, brand: "Zzqx Test", productName: `Zzqx ${slug}`, image });

describe("brand collage", () => {
  it("takes up to four distinct pictures, skipping products with none", () => {
    const imgs = collageImages([
      product("a", "/images/a.png"), product("b"), product("c", "/images/a.png"),
      product("d", "/images/d.png"), product("e", "/images/e.png"), product("f", "/images/f.png"), product("g", "/images/g.png"),
    ]);
    expect(imgs).toEqual(["/images/a.png", "/images/d.png", "/images/e.png", "/images/f.png"]);
  });

  it("draws remote pictures through the cleaned-up tile route", () => {
    expect(collageImages([product("abc", "https://example.com/x.jpg")])[0]).toMatch(/^\/api\/tile\/abc\?v=/);
  });

  it("shows one cell per picture, and the logo when there is none", () => {
    for (const n of [1, 2, 3, 4]) {
      const html = renderToStaticMarkup(<BrandCollage images={Array.from({ length: n }, (_, i) => `/images/${i}.png`)} name="Zzqx" logoUrl={null} />);
      expect(html.match(/<img/g)?.length).toBe(n);
    }
    const empty = renderToStaticMarkup(<BrandCollage images={[]} name="Zzqx Test" logoUrl={null} />);
    expect(empty).not.toContain("/images/");
    expect(empty).toContain("ZT");
  });
});
