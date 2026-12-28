"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, SlidersHorizontal, X } from "lucide-react";
import type { ProductScorecard } from "@/data/brands/types";
import { track } from "@/lib/analytics";
import {
  EMPTY_FILTERS, FILTER_KEYS, FILTER_LABELS, SORT_LABELS, activeFilterCount, computeFacets, defaultSort,
  filterAndSort, productGroup, searchWithState, stateFromParams,
  type FilterKey, type RegistryFilters, type SortKey,
} from "@/lib/registry-filters";
import { CompareTray } from "@/components/compare/CompareTray";
import { CompareNotice } from "@/components/compare/CompareNotice";
import { compareBlock, compareTypeOf } from "@/lib/compare-group";
import { seedImageFor } from "@/lib/home-shelf";
import { useSignInGate } from "@/components/auth/useSignInGate";
import { useReviewRunner } from "@/components/scorecards/useReviewRunner";
import { isProductLink } from "@/lib/product-link";
import { FilterMenu, FilterSheet, RatingFilter } from "./FilterPanel";
import MarketCard, { productId } from "./MarketCard";
import ProductSearch, { type SearchOutcome } from "./ProductSearch";
import { useRearrange } from "./useRearrange";
import css from "./products.module.css";

/* The /products marketplace: one search box, a filter bar that stays in view, and the grid of product cards. The search box looks through the
   analysed products as you type and offers to analyse a product that is not there (ProductSearch). Everything is chosen and counted in the browser
   from the products the page passes in (see registry-filters.ts), and the choices are kept in the URL so a filtered view can be shared.

   The first render is the unfiltered list, so the server HTML already carries the
   first cards; a shared URL's choices are applied right after hydration.

   Looking at the list, searching, sorting, filtering and comparing are open to everyone. Only
   opening a product needs a sign-in (useSignInGate): the popup comes up in place of the page. */

const PAGE_SIZE = 24;
const SHELL = "max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pb-16 md:pb-24";

const EMPTY_INTRO = "Paste a product name or link and we’ll analyse it, free.";

export default function BrandsMarketplace({ products, intro = EMPTY_INTRO }: { products: ProductScorecard[]; /** The line under the empty search box. */ intro?: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey | null>(null);
  const [filters, setFilters] = useState<RegistryFilters>(EMPTY_FILTERS);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [comparingIds, setComparingIds] = useState<string[]>([]);
  // The message shown when a product cannot join the comparison. `group` is the /products product type of the products already picked, for the filter button.
  const [compareNotice, setCompareNotice] = useState<{ kind: "unfiled" | "full" | "type"; message: string; group: string | null } | null>(null);
  const { openLink } = useSignInGate();
  const { state: runState, run, reset, busy } = useReviewRunner();
  const resultsRef = useRef<HTMLDivElement>(null);

  // A shared link's search, sort and filters, applied once after hydration.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const s = stateFromParams(new URLSearchParams(window.location.search));
      setQuery(s.query);
      setSort(s.sort);
      setFilters(s.filters);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const writeUrl = useCallback((next: { query: string; sort: SortKey | null; filters: RegistryFilters }) => {
    const search = searchWithState(window.location.search, next);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`);
  }, []);

  const applyQuery = (q: string) => {
    setQuery(q);
    setVisible(PAGE_SIZE);
    writeUrl({ query: q, sort, filters });
  };
  const changeSort = (s: SortKey) => {
    setSort(s);
    setVisible(PAGE_SIZE);
    writeUrl({ query, sort: s, filters });
  };
  const toggleFilter = (key: FilterKey, value: string) => {
    const has = filters[key].includes(value);
    const next = { ...filters, [key]: has ? filters[key].filter((v) => v !== value) : [...filters[key], value] };
    setFilters(next);
    setVisible(PAGE_SIZE);
    writeUrl({ query, sort, filters: next });
    track("filter_changed", { group: key, value, on: !has });
  };
  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setVisible(PAGE_SIZE);
    writeUrl({ query, sort, filters: EMPTY_FILTERS });
  };
  const clearAll = () => {
    setQuery("");
    setSort(null);
    setFilters(EMPTY_FILTERS);
    setVisible(PAGE_SIZE);
    writeUrl({ query: "", sort: null, filters: EMPTY_FILTERS });
  };

  // Typing stays instant; the list catches up a beat later.
  // A pasted link is for the analyser, not the list: the list stays whole behind it.
  const link = isProductLink(query);
  const deferredQuery = useDeferredValue(link ? "" : query);
  const effectiveSort: SortKey = sort && !(sort === "best_match" && !deferredQuery.trim()) ? sort : defaultSort(deferredQuery);

  const results = useMemo(
    () => filterAndSort(products, { filters, query: deferredQuery, sort: effectiveSort }),
    [products, filters, deferredQuery, effectiveSort],
  );
  const facets = useMemo(() => computeFacets(products, filters, deferredQuery), [products, filters, deferredQuery]);
  const activeCount = activeFilterCount(filters);
  const sheetCount = activeCount - filters.standing.length; // the ratings are beside the button, not in the sheet
  const shown = results.slice(0, visible);
  const gridRef = useRearrange<HTMLDivElement>(shown.map(productId).join("|"));

  // What the search alone finds, before any filter: "we have not analysed this" must never be said because a filter hides it.
  const searchCount = useMemo(
    () => (activeCount && deferredQuery.trim() ? filterAndSort(products, { filters: EMPTY_FILTERS, query: deferredQuery, sort: "best_match" }).length : results.length),
    [products, deferredQuery, activeCount, results.length],
  );
  const outcome: SearchOutcome = link ? { kind: "none", link: true } : !deferredQuery.trim() ? { kind: "idle" } : searchCount ? { kind: "matches", count: searchCount } : { kind: "none", link: false };
  const emptySearch = results.length === 0 && activeCount === 0;
  const nothingFound = outcome.kind === "none" && !outcome.link;

  // How often the list does not have what people look for (the text itself is not sent), counted once they stop typing.
  useEffect(() => {
    if (!nothingFound) return;
    const t = window.setTimeout(() => track("product_search_no_match"), 1200);
    return () => window.clearTimeout(t);
  }, [nothingFound, deferredQuery]);

  const analyse = (text: string, opts?: { newAnalysis?: boolean }) => {
    track("product_search_analyse", { matches: searchCount, link });
    void run(text, opts);
  };
  const goToResults = () => resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  /** A choice made halfway down a long list shortens it: go back to its top, or the visitor is left looking at the footer. */
  const backToTop = () => {
    const el = resultsRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "instant" });
  };

  // ── Compare ───────────────────────────────────────────────────────────────
  // Products are compared only with products of the same type: the first one picked sets the type. A product of another type is greyed on its card, and
  // pressing it opens a message that can be closed (compare-group.ts holds the rule, and /compare checks it again).
  const typeById = useMemo(() => new Map(products.map((p) => [productId(p), compareTypeOf(p)])), [products]);
  const pickedTypes = comparingIds.map((id) => typeById.get(id) ?? null);
  const compareType = pickedTypes[0] ?? null;
  const blockFor = (id: string) => compareBlock({ picked: pickedTypes, alreadyIn: comparingIds.includes(id), candidateType: typeById.get(id) ?? null });
  const toggleCompare = (id: string) => {
    if (comparingIds.includes(id)) {
      setComparingIds(comparingIds.filter((i) => i !== id));
      setCompareNotice(null);
      return;
    }
    const block = blockFor(id);
    if (block) {
      const first = products.find((p) => productId(p) === comparingIds[0]);
      const group = block.kind === "type" && first ? productGroup(first) : null;
      // The filter is the wider /products type ("Hair care"); the comparison can be narrower ("Conditioners"). Say so, so the button is not a surprise.
      const wider = group && compareType && group !== compareType ? ` The ${group} filter also lists other types; only ${compareType} stay clickable.` : "";
      setCompareNotice({ ...block, message: block.message + wider, group });
      track("compare_blocked", { kind: block.kind });
      return;
    }
    setCompareNotice(null);
    setComparingIds([...comparingIds, id]);
  };
  // "Show only Sunscreens": the Product type filter set to the type being compared, and the list brought back into view.
  const showOnlyGroup = (group: string) => {
    const next = { ...filters, category: [group] };
    setFilters(next);
    setVisible(PAGE_SIZE);
    writeUrl({ query, sort, filters: next });
    track("filter_changed", { group: "category", value: group, on: true, via: "compare_notice" });
    setCompareNotice(null);
    goToResults();
  };
  const comparingProducts = useMemo(
    () => comparingIds.map((id) => products.find((p) => productId(p) === id)).filter((p): p is ProductScorecard => !!p),
    [comparingIds, products],
  );

  const sortOptions = (Object.keys(SORT_LABELS) as SortKey[]).filter((k) => k !== "best_match" || deferredQuery.trim());

  const search = (
    <ProductSearch
      query={query}
      onQuery={applyQuery}
      outcome={outcome}
      intro={intro}
      state={runState}
      busy={busy}
      onAnalyse={analyse}
      onDismiss={reset}
      onGoToResults={goToResults}
    />
  );

  // Nothing analysed yet: filters and "No products match" would all be empty, so say what is happening. The search box analyses a product now.
  if (products.length === 0) {
    return (
      <section className={SHELL}>
        {search}
        <div className="py-14">
          <h2 className="font-display font-light text-[32px] leading-[1.1] text-[#282828]">Products appear here as we analyse them</h2>
          <p className="mt-3 max-w-[52ch] text-[17px] leading-[1.55] text-[#4a4a4a]">No product is listed right now. Search for one above and we will analyse it and open the result.</p>
        </div>
      </section>
    );
  }

  const toggle = (key: FilterKey, value: string) => {
    toggleFilter(key, value);
    backToTop();
  };

  return (
    <section className={SHELL} aria-label="Products">
      {search}

      {/* The filter bar: stays under the header while the list scrolls. Nothing to filter when the search itself finds nothing. */}
      <div hidden={emptySearch} className="sticky top-[var(--bar-h)] lg:top-20 z-40 -mx-5 sm:-mx-8 lg:-mx-12 mt-2 border-b border-[#e5dfd6] bg-white px-5 sm:px-8 lg:px-12">
        <div className="flex h-16 items-center gap-1">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            className="mr-1 inline-flex h-11 items-center gap-2 rounded-full border border-[#282828] px-4 max-[359px]:mr-0 max-[359px]:px-3 text-[15px] font-semibold text-[#282828] transition-[scale] duration-100 active:scale-[0.96] lg:hidden"
          >
            <SlidersHorizontal aria-hidden size={16} />
            Filters
            {sheetCount > 0 && <span className="tabular-nums text-[#1d6b64]">{sheetCount}<span className="sr-only"> chosen</span></span>}
          </button>
          <div className="lg:-ml-3"><RatingFilter options={facets.standing} chosen={filters.standing} onToggle={toggle} /></div>
          <div className="hidden lg:flex items-center gap-1 border-l border-[#e5dfd6] pl-3 ml-2">
            <FilterMenu label={FILTER_LABELS.category} groups={["category"]} facets={facets} filters={filters} onToggle={toggle} />
            <FilterMenu label={FILTER_LABELS.brand} groups={["brand"]} facets={facets} filters={filters} onToggle={toggle} />
            <FilterMenu label={FILTER_LABELS.price} groups={["price"]} facets={facets} filters={filters} onToggle={toggle} />
            <FilterMenu label="More" groups={["active", "suitability"]} facets={facets} filters={filters} onToggle={toggle} />
          </div>
          <label className="relative ml-auto inline-flex h-11 min-w-11 flex-none items-center justify-center rounded-full transition-colors duration-100 hover:bg-[#f1ede7] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#248179] sm:justify-end sm:px-3.5">
            <ArrowUpDown aria-hidden size={17} className="flex-none text-[#282828]" />
            <span aria-hidden className="ml-2 hidden whitespace-nowrap text-[15px] text-[#282828] sm:inline">{SORT_LABELS[effectiveSort]}</span>
            {/* The real control lies over the label: the phone's own picker opens, and its text stays 16px so the page does not zoom. */}
            <select
              value={effectiveSort}
              onChange={(e) => {
                changeSort(e.target.value as SortKey);
                backToTop();
              }}
              aria-label="Sort products"
              className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-[16px] opacity-0"
            >
              {sortOptions.map((k) => (
                <option key={k} value={k}>{SORT_LABELS[k]}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div ref={resultsRef} className="scroll-mt-32 lg:scroll-mt-36">
        {/* How many, and what is chosen */}
        <div className={`${emptySearch ? "hidden" : "flex"} min-h-11 flex-wrap items-center gap-2 py-3`}>
          <p className="mr-2 text-[16px] text-[#4a4a4a]" aria-live="polite">
            <strong className="font-semibold tabular-nums text-[#282828]">{results.length}</strong> {results.length === 1 ? "product" : "products"}
          </p>
          {FILTER_KEYS.flatMap((k) =>
            filters[k].map((v) => (
              <button
                key={`${k}:${v}`}
                type="button"
                onClick={() => toggle(k, v)}
                aria-label={`Remove filter ${FILTER_LABELS[k]}: ${v}`}
                className={`${css.settle} inline-flex h-11 items-center gap-1.5 rounded-full bg-[#e3f1ef] px-4 text-[15px] font-semibold text-[#1d6b64] transition-[background-color,scale] duration-100 hover:bg-[#d3eae7] active:scale-[0.96]`}
              >
                {v}
                <X aria-hidden size={15} />
              </button>
            )),
          )}
          {activeCount > 1 && (
            <button type="button" onClick={clearFilters} className="inline-flex h-11 items-center px-2 text-[15px] font-semibold text-[#1d6b64] underline decoration-1 underline-offset-4 hover:decoration-2">
              Clear all
            </button>
          )}
        </div>

        {results.length > 0 ? (
          <>
            <div ref={gridRef} className="relative grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
              {shown.map((p, i) => (
                <div key={productId(p)} data-id={productId(p)}>
                  <MarketCard
                    product={p}
                    comparing={comparingIds.includes(productId(p))}
                    compareBlock={blockFor(productId(p))?.message ?? null}
                    onCompare={toggleCompare}
                    onOpen={openLink}
                    eager={i < 4}
                  />
                </div>
              ))}
            </div>
            {results.length > shown.length && (
              <div className="flex flex-col items-center gap-3 pt-14">
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="h-12 rounded-lg border border-[#282828] px-7 text-[16px] font-semibold text-[#282828] transition-[background-color,scale] duration-100 hover:bg-[#f1ede7] active:scale-[0.97]"
                >
                  Show {Math.min(PAGE_SIZE, results.length - shown.length)} more
                </button>
                <p className="text-[15px] tabular-nums text-[#4a4a4a]">{shown.length} of {results.length}</p>
              </div>
            )}
          </>
        ) : searchCount > 0 || !query.trim() ? (
          // The filters hide everything (the search itself found some): one press shows them again.
          <div className={`${css.settle} py-14`}>
            <h2 className="font-display font-light text-[32px] leading-[1.1] text-[#282828]">No products match these filters</h2>
            <button type="button" onClick={clearFilters} className="mt-5 h-12 rounded-lg bg-[#248179] px-6 text-[16px] font-semibold text-white transition-[background-color,scale] duration-100 hover:bg-[#1d6b64] active:scale-[0.97]">
              Clear the filters
            </button>
          </div>
        ) : (
          <div className={`${css.settle} py-10`}>
            <button type="button" onClick={clearAll} className="inline-flex min-h-11 items-center text-[16px] font-semibold text-[#1d6b64] underline decoration-1 underline-offset-4 hover:decoration-2">
              Show all {products.length} products
            </button>
          </div>
        )}

        <p className="pt-10 text-[15px] text-[#4a4a4a]">Ratings come from the Clean Sheet analyser. They are not certifications.</p>
      </div>

      {sheetOpen && (
        <FilterSheet
          facets={facets}
          filters={filters}
          onToggle={toggle}
          onClear={clearFilters}
          onClose={() => setSheetOpen(false)}
          resultCount={results.length}
          activeCount={activeCount}
        />
      )}

      {/* Compare */}
      {compareNotice && (
        <CompareNotice
          title={compareNotice.kind === "type" ? "Compare like with like" : compareNotice.kind === "full" ? "Your list is full" : "This one cannot be compared yet"}
          message={compareNotice.message}
          actionLabel={compareNotice.group && !(filters.category.length === 1 && filters.category[0] === compareNotice.group) ? `Show only ${compareNotice.group}` : undefined}
          onAction={compareNotice.group ? () => showOnlyGroup(compareNotice.group!) : undefined}
          onClose={() => setCompareNotice(null)}
        />
      )}
      <CompareTray
        items={comparingProducts.map((p) => ({ id: productId(p), slug: p.slug, brand: p.brand, name: p.productName, image: seedImageFor(p) ?? p.image ?? null }))}
        type={compareType}
        onRemove={toggleCompare}
        onClearAll={() => { setComparingIds([]); setCompareNotice(null); }}
      />
      {comparingIds.length > 0 && <div className="h-20" />}
    </section>
  );
}
