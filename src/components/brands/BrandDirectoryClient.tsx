"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import { Search, X } from "lucide-react";
import type { PortfolioStanding, StandingColor, StandingCounts } from "@/lib/brand-directory";
import { ratingKeyOf } from "@/components/scorecards/pill-palette";
import { isTileRoute } from "@/lib/tile-image";
import { COLOR, COLOR_ORDER, countsText, indexLetter, searchBrands, sortBrands, type BrandCardData } from "./brand-directory-shared";
import css from "./brands.module.css";

export type { BrandCardData, BrandSort } from "./brand-directory-shared";
export { productCountOf, sortBrands } from "./brand-directory-shared";

const WRAP = "mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-12";
const STANDING: Partial<Record<PortfolioStanding, string>> = { green: "Mostly green", yellow: "Mostly yellow", red: "Mostly red", mixed: "Mixed" };
const COLOR_WORD: Record<StandingColor, string> = { green: "Green", yellow: "Yellow", red: "Red", unrated: "Not rated" };
/** How many search results are shown large, with their pack shots; the rest go in the A to Z below them. */
const LEAD_RESULTS = 8;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const isColor = (v: string | null): v is StandingColor => !!v && (COLOR_ORDER as readonly string[]).includes(v);

function Marks({ counts }: { counts: StandingCounts }) {
  return (
    <span aria-hidden className="flex flex-wrap gap-[3px]">
      {COLOR_ORDER.flatMap((c) => Array.from({ length: counts[c] }, (_, i) => (
        <span key={c + i} className="h-[9px] w-[9px] rounded-full" style={c === "unrated" ? { border: "1.5px solid #8b8580" } : { background: COLOR[c] }} />
      )))}
    </span>
  );
}

/* Every analysed product as one dot, in rating order. A picture of the numbers beside it, so it is hidden from screen readers and is not in the tab
   order: the same brands and counts are all in the lists below. */
const Field = memo(function Field({ brands, lit, color, active, onActive, onOpen }: {
  brands: BrandCardData[]; lit: Set<string>; color: StandingColor | null; active: string | null;
  onActive: (slug: string | null) => void; onOpen: (slug: string) => void;
}) {
  const dots = useMemo(() => {
    const ordered = sortBrands(brands, "products");
    return COLOR_ORDER.flatMap((c) => ordered.flatMap((b) => Array.from({ length: b.counts[c] }, () => ({ slug: b.slug, c }))));
  }, [brands]);
  const slugAt = (e: { target: EventTarget }) => (e.target as HTMLElement).closest<HTMLElement>("[data-s]")?.dataset.s ?? null;
  return (
    <div aria-hidden className={`${css.field} ${dots.length > 420 ? css.dense : ""}`}
      onPointerOver={(e: PointerEvent) => onActive(slugAt(e))}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") onActive(null); }}
      onClick={(e) => { const s = slugAt(e); if (s && (e.nativeEvent as globalThis.PointerEvent).pointerType !== "touch") onOpen(s); }}>
      {dots.map((d, i) => {
        const on = lit.has(d.slug) && (!color || color === d.c) && (!active || active === d.slug);
        return <span key={i} className={css.dot} data-s={d.slug} data-c={d.c} data-off={on ? undefined : ""} data-on={active === d.slug && on ? "" : undefined}
          style={{ "--c": COLOR[d.c], "--i": i / dots.length } as CSSProperties} />;
      })}
    </div>
  );
});

/** One pack shot. A picture that fails to load is left out, so a row never shows a broken image. */
function Shot({ src, at, fromEnd }: { src: string; at: number; fromEnd: number }) {
  const [failed, setFailed] = useState(false);
  // It can fail before React is listening: look at the finished image as it is attached.
  const check = (el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth === 0) setFailed(true); };
  if (failed) return null;
  return (
    <span className={`${css.shot} relative h-[60px] w-[60px] flex-none overflow-hidden rounded-xl border border-[#e5dfd6] bg-white not-first:-ml-7 lg:h-[72px] lg:w-[72px] lg:not-first:-ml-8 ${at > 2 ? "max-lg:hidden" : ""}`}
      style={{ "--from-end": fromEnd } as CSSProperties}>
      <Image ref={check} src={src} alt="" fill sizes="72px" unoptimized={isTileRoute(src)} onError={() => setFailed(true)} className="object-contain p-1.5" />
    </span>
  );
}

const Row = memo(function Row({ brand, first, opening }: { brand: BrandCardData; first: boolean; opening: boolean }) {
  const standing = STANDING[brand.standing];
  const facts = [brand.founded && `Since ${brand.founded}`, brand.countryOfOrigin].filter(Boolean).join(", ");
  return (
    <li className="border-b border-[#e5dfd6]">
      <Link href={"/brands/" + brand.slug}
        className={`${css.row} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 lg:min-h-[104px] lg:grid-cols-[minmax(0,1fr)_280px_232px] lg:gap-x-8 text-[#282828]`}>
        <span className="min-w-0">
          <span className={`${css.name} block font-display font-light text-[clamp(28px,4vw,44px)] leading-[1.08] tracking-[-0.025em] [overflow-wrap:anywhere]`}>{brand.name}</span>
          {(facts || first) && (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 text-[14px] text-[#55504d]">
              {facts}
              {first && <kbd aria-hidden className="hidden rounded border border-[#d5cec4] px-1.5 font-sans text-[12px] lg:inline">{opening ? "Opening…" : "Enter to open"}</kbd>}
            </span>
          )}
        </span>
        <span className="col-start-1 row-start-2 flex flex-col gap-1.5 text-[14px] leading-snug text-[#4a4a4a] lg:col-start-2 lg:row-start-1">
          <Marks counts={brand.counts} />
          {standing && <strong className="text-[16px] font-semibold text-[#282828]">{standing}</strong>}
          <span>{countsText(brand.counts)}</span>
        </span>
        <span aria-hidden className="row-span-2 flex justify-end self-center lg:row-span-1">
          {brand.images.map((src, i) => (
            <Shot key={src} src={src} at={i} fromEnd={brand.images.length - 1 - i} />
          ))}
        </span>
      </Link>
    </li>
  );
});

const Index = memo(function Index({ brands }: { brands: BrandCardData[] }) {
  const groups = useMemo(() => {
    const out = new Map<string, BrandCardData[]>();
    for (const b of sortBrands(brands, "name")) out.set(indexLetter(b.name), [...(out.get(indexLetter(b.name)) ?? []), b]);
    return [...out];
  }, [brands]);
  return (
    <>
    {groups.length > 5 && (
      <nav aria-label="Jump to a letter" className="-mx-3 mb-6 flex flex-wrap">
        {groups.map(([letter]) => (
          <a key={letter} href={"#letter-" + letter} className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg px-2 text-[17px] font-medium text-[#248179] transition-[background-color,scale] duration-100 hover:bg-[#edf8f7] active:scale-90">{letter}</a>
        ))}
      </nav>
    )}
    <div className="gap-x-10 sm:columns-2 lg:columns-3 lg:gap-x-14">
      {groups.map(([letter, list]) => (
        <section key={letter} aria-label={letter} className="pb-8">
          <h3 id={"letter-" + letter} className="scroll-mt-[160px] break-after-avoid lg:scroll-mt-[190px] font-display font-light text-[44px] leading-none text-[#248179]">{letter}</h3>
          <ul>
            {list.map((b) => (
              <li key={b.slug} className="break-inside-avoid border-b border-[#efe9e0]">
                <Link href={"/brands/" + b.slug} className="group flex min-h-[60px] items-center justify-between gap-4 py-2.5 text-[#282828]">
                  <span className="min-w-0">
                    <span className="block text-[17px] font-medium leading-snug underline decoration-transparent underline-offset-4 transition-colors duration-100 [overflow-wrap:anywhere] group-hover:text-[#248179] group-hover:decoration-current">{b.name}</span>
                    <span className="block text-[13px] leading-snug text-[#55504d]">{countsText(b.counts)}</span>
                  </span>
                  <span className="flex-none"><Marks counts={b.counts} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
    </>
  );
});

function Head({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-5 grid gap-x-8 gap-y-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:items-end">
      <h2 className="font-display font-light text-[clamp(30px,4vw,44px)] leading-[1.08] text-[#282828] text-balance">{title}</h2>
      {note && <p className="max-w-[60ch] text-[16px] leading-[1.55] text-[#4a4a4a]">{note}</p>}
    </div>
  );
}

export default function BrandDirectoryClient({ brands }: { brands: BrandCardData[] }) {
  const router = useRouter();
  const [opening, startOpening] = useTransition();
  const [query, setQuery] = useState("");
  const [color, setColor] = useState<StandingColor | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Coming back from a brand's page, or opening a shared link, brings back the search it was opened from.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const rating = params.get("rating");
      if (params.get("q")) setQuery(params.get("q") ?? "");
      if (isColor(rating)) setColor(rating);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const change = (q: string, c: StandingColor | null) => {
    setQuery(q);
    setColor(c);
    setActive(null);
    const params = new URLSearchParams(window.location.search);
    if (q.trim()) params.set("q", q.trim()); else params.delete("q");
    if (c) params.set("rating", c); else params.delete("rating");
    window.history.replaceState(null, "", window.location.pathname + (params.size ? "?" + params : ""));
    const el = top.current;
    if (!el) return;
    // The first letter brings the search up under the header, so the results are on screen. From far down the list, jump back to where they start.
    const starting = !query.trim() && !!q.trim();
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "instant" });
    else if (starting) el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  const totals = useMemo(() => {
    const out: StandingCounts = { green: 0, yellow: 0, red: 0, unrated: 0 };
    for (const b of brands) for (const c of COLOR_ORDER) out[c] += b.counts[c];
    return out;
  }, [brands]);
  const found = useMemo(() => searchBrands(brands, query).filter((b) => !color || b.counts[color] > 0), [brands, query, color]);
  const lit = useMemo(() => new Set(found.map((b) => b.slug)), [found]);

  // No product has been analysed yet: say so, instead of a search box and an empty result.
  if (!brands.length) {
    return (
      <section className={`${WRAP} pb-24`}>
        <div className="border-t-2 border-[#282828] pt-8">
          <h2 className="font-display font-light text-[30px] sm:text-[40px] leading-[1.1] text-[#282828]">Brands appear here as we analyse their products</h2>
          <p className="mt-4 max-w-[60ch] text-[17px] leading-[1.6] text-[#4a4a4a]">
            There is no analysed product to list a brand for right now. Analyse a product and its brand is listed here, with every other product of that brand we have analysed.
          </p>
          <Link href="/products" className="mt-7 inline-flex h-12 items-center rounded-lg bg-[#248179] px-6 text-[16px] font-bold text-white transition-colors hover:bg-[#1d6b64]">
            Analyse a product
          </Link>
        </div>
      </section>
    );
  }

  const searching = query.trim() !== "";
  const products = COLOR_ORDER.reduce((n, c) => n + totals[c], 0);
  const lead = searching ? found.slice(0, LEAD_RESULTS) : sortBrands(found.filter((b) => STANDING[b.standing]), "products");
  const leadSlugs = new Set(lead.map((b) => b.slug));
  const rest = found.filter((b) => !leadSlugs.has(b.slug));
  const activeBrand = active ? brands.find((b) => b.slug === active) : undefined;
  const withColor = color ? ` with a ${color === "unrated" ? "product not rated yet" : `${color} product`}` : "";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!searching || !found.length) return;
    // On a phone, the keyboard's button puts the keyboard away and shows the results; with a keyboard, Enter opens the first one.
    if (window.matchMedia("(pointer: coarse)").matches) input.current?.blur();
    else startOpening(() => router.push("/brands/" + found[0].slug));
  };

  return (
    <div ref={top} className="scroll-mt-[64px] lg:scroll-mt-[80px]">
      <div className="sticky top-[var(--bar-h)] z-30 bg-white lg:top-[80px]">
        <form role="search" onSubmit={submit} className={`${WRAP} py-2`}>
          <div className={`${css.search} flex items-center gap-3`}>
            <Search aria-hidden size={24} strokeWidth={1.75} className="flex-none text-[#248179]" />
            <input ref={input} type="search" value={query} aria-label="Search brands" placeholder="Search a brand" autoComplete="off" spellCheck={false} enterKeyHint="search"
              onChange={(e) => change(e.target.value, color)}
              onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); change("", color); } }}
              className="h-14 min-w-0 flex-1 bg-transparent font-display font-light text-[24px] text-[#282828] outline-none placeholder:text-[#6f6a66] sm:h-16 sm:text-[30px]" />
            {color && (
              <button type="button" onClick={() => change(query, null)} aria-label={`Stop showing only ${COLOR_WORD[color].toLowerCase()}`}
                className="inline-flex h-11 flex-none cursor-pointer items-center gap-2 rounded-full bg-[#f3f0eb] px-4 text-[15px] text-[#282828] transition-[background-color,scale] duration-100 hover:bg-[#e8e3db] active:scale-95">
                {COLOR_WORD[color]} <X aria-hidden size={16} />
              </button>
            )}
            {searching && (
              <button type="button" aria-label="Clear search" onClick={() => { change("", color); input.current?.focus(); }}
                className="inline-flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full text-[#282828] transition-[background-color,scale] duration-100 hover:bg-[#f3f0eb] active:scale-90">
                <X aria-hidden size={22} />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* On a phone the results take the dots' place while searching, so they sit right above the keyboard. */}
      <section aria-label="All products by rating" className={`${WRAP} pt-6 ${searching ? "max-sm:hidden" : ""}`}>
        <Field brands={brands} lit={lit} color={color} active={active} onActive={setActive} onOpen={(slug) => router.push("/brands/" + slug)} />
        <p className="mt-3 min-h-[48px] text-[15px] leading-[1.6] text-[#4a4a4a] sm:min-h-[24px]">
          {activeBrand ? (
            <><Link href={"/brands/" + activeBrand.slug} className="font-semibold text-[#248179] underline underline-offset-4">{activeBrand.name}</Link>{" "}{countsText(activeBrand.counts)}</>
          ) : <>{plural(products, "product", "products")} from {plural(brands.length, "brand", "brands")}. Each dot is one product.</>}
        </p>
        {!searching && (
          <div role="group" aria-label="Show brands by product rating" className="-mx-3 mt-3 grid grid-cols-2 sm:-mx-4 lg:grid-cols-4">
            {COLOR_ORDER.map((c) => {
              const on = color === c;
              return (
                <button key={c} type="button" aria-pressed={on} disabled={!totals[c]} onClick={() => change(query, on ? null : c)}
                  className={`flex cursor-pointer flex-col items-start gap-1 rounded-xl px-3 pb-4 pt-3 text-left transition-[background-color,scale] duration-100 active:scale-[0.98] disabled:cursor-default disabled:opacity-60 sm:px-4 ${on ? "bg-[#282828] text-white" : "text-[#282828] enabled:hover:bg-[#f6f4f1]"}`}>
                  <span className="font-display font-light text-[40px] leading-none tabular-nums sm:text-[52px]">{totals[c]}</span>
                  <span className="flex items-center gap-2 text-[16px] font-semibold">
                    <span aria-hidden className="h-3 w-3 flex-none rounded-full" style={c === "unrated" ? { border: "1.5px solid currentColor" } : { background: COLOR[c] }} />
                    {COLOR_WORD[c]}
                  </span>
                  <span className={`text-[14px] leading-snug ${on ? "text-white" : "text-[#4a4a4a]"}`}>{ratingKeyOf(c === "unrated" ? null : c).title}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <p aria-live="polite" className={searching || color ? `${WRAP} pt-6 text-[16px] text-[#4a4a4a]` : "sr-only"}>
        {found.length ? `${plural(found.length, "brand", "brands")}${withColor}` : ""}
      </p>

      <div key={searching ? "search" : color ?? "all"} className={`${WRAP} ${searching || color ? css.swap : ""}`}>
        {!found.length && (
          <div className="py-10">
            <h2 className="font-display font-light text-[clamp(28px,4vw,44px)] leading-[1.12] text-[#282828] [overflow-wrap:anywhere]">
              {searching ? <>No analysed brand matches “{query.trim()}”{withColor}.</> : <>No brand{withColor}.</>}
            </h2>
            <p className="mt-4 max-w-[60ch] text-[17px] leading-[1.6] text-[#4a4a4a]">
              {color && searching
                ? <button type="button" onClick={() => change(query, null)} className="cursor-pointer text-[#248179] underline underline-offset-4">Search all ratings</button>
                : <>Check the spelling, or <Link href="/products" className="text-[#248179] underline underline-offset-4">analyse one of its products</Link> and the brand appears here.</>}
            </p>
          </div>
        )}

        {lead.length > 0 && (
          <section className={searching ? "pt-2" : "pt-14 lg:pt-20"}>
            {!searching && <Head title="The brands we know best" note="Three or more of their products are rated, which is enough to say what most of them are. Most products first." />}
            <ul className="border-t-2 border-[#282828]">
              {lead.map((b, i) => <Row key={b.slug} brand={b} first={searching && i === 0} opening={opening && i === 0} />)}
            </ul>
          </section>
        )}

        {rest.length > 0 && (
          <section className="pt-14 lg:pt-20">
            {searching
              ? <Head title="More matches" />
              : <Head title="Everyone else, A to Z" note="Two rated products at most, which is too few to sum up a brand. So we show each product and leave it there." />}
            <div className="border-t-2 border-[#282828] pt-6"><Index brands={rest} /></div>
          </section>
        )}
      </div>
    </div>
  );
}
