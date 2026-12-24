"use client";

import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, X, ExternalLink } from "lucide-react";
import { hasFlag, statusWord, type DirectoryIngredient, type DirectoryRow, type FlagName } from "@/lib/ingredient-directory-rows";

function toSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
}

function concernStyle(level: string): { bg: string; text: string; dot: string } {
  const l = level.toLowerCase();
  if (l === "high") return { bg: "bg-red-50", text: "text-red-700", dot: "bg-red-500" };
  if (l === "medium") return { bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500" };
  if (l.includes("low-medium") || l.includes("low (fcf)")) return { bg: "bg-yellow-50", text: "text-yellow-700", dot: "bg-yellow-500" };
  if (l.startsWith("low")) return { bg: "bg-green-50", text: "text-green-700", dot: "bg-green-500" };
  return { bg: "bg-[#f9f8f7]", text: "text-[#4a4a4a]", dot: "bg-ink-500" };
}

function ConcernBadge({ level }: { level: string }) {
  const { bg, text, dot } = concernStyle(level);
  const label = !level.trim() ? "Not assessed" : level.length > 18 ? level.split(" ")[0] : level;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-normal px-2.5 py-1 rounded-full ${bg} ${text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} flex-shrink-0`} />
      {label}
    </span>
  );
}

function FlagBadge({ label, active }: { label: string; active: boolean }) {
  if (!active) return null;
  const styles: Record<string, string> = {
    SVHC: "bg-red-100 text-red-700 border-red-200",
    CMR: "bg-red-100 text-red-700 border-red-200",
    Allergen: "bg-amber-100 text-amber-700 border-amber-200",
    Endocrine: "bg-purple-100 text-purple-700 border-purple-200",
    "Baby Caution": "bg-blue-100 text-blue-700 border-blue-200",
  };
  return (
    <span className={`inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded border ${styles[label] ?? "bg-[#f1eee9] text-[#4a4a4a] border-[#e5dfd6]"}`}>
      {label}
    </span>
  );
}

/* The status arrives as a word (statusWord in ingredient-directory-rows, negation-aware: "not restricted or prohibited" is
   Permitted), or as the stored text when it is none of the three. */
function StatusCell({ status }: { status?: string }) {
  if (!status) return <span className="text-ink-500 text-xs">-</span>;
  if (status === "Banned") return <span className="text-red-600 text-xs font-medium">Banned</span>;
  if (status === "Restricted") return <span className="text-amber-700 text-xs font-normal">Restricted</span>;
  if (status === "Permitted") return <span className="text-green-700 text-xs">Permitted</span>;
  return <span className="text-ink-700 text-xs">{status}</span>;
}

/* The detail panel's own status line reads the full stored text, so it classifies it the same way. */
function DetailStatus({ status }: { status: string }) {
  return <StatusCell status={statusWord(status)} />;
}

function FlagBadges({ flags, names }: { flags: number; names: FlagName[] }) {
  return <>{names.map((n) => <FlagBadge key={n} label={n} active={hasFlag(flags, n)} />)}</>;
}

type Detail = { state: "loading" } | { state: "ready"; ing: DirectoryIngredient } | { state: "failed" };

function DetailPanel({ row, onClose }: { row: DirectoryRow; onClose: () => void }) {
  const slug = toSlug(row.n);
  const [detail, setDetail] = useState<Detail>({ state: "loading" });
  useEffect(() => {
    let live = true;
    fetch(`/api/ingredients/${slug}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((ing: DirectoryIngredient) => { if (live) setDetail({ state: "ready", ing }); })
      .catch(() => { if (live) setDetail({ state: "failed" }); });
    return () => { live = false; };
  }, [slug]);
  const ing = detail.state === "ready" ? detail.ing : null;

  // A native modal dialog: the browser keeps Tab inside it, closes it on Escape and hands focus back to the row that opened it.
  // (A layout effect, so its cleanup closes the dialog while it is still in the page: a removed dialog cannot hand focus back.)
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      el?.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ingredient-panel-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none bg-transparent p-3 sm:p-6 open:flex items-start justify-end backdrop:bg-[#282828]/45"
    >
      <div className="bg-white rounded-[20px] shadow-2xl w-full max-w-xl max-h-full overflow-y-auto overscroll-contain">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-[#e5dfd6] px-6 py-5 flex items-start justify-between gap-4 z-10">
          <div>
            <h2 id="ingredient-panel-title" className="font-display font-light text-[26px] text-[#282828] leading-tight">{row.n}</h2>
            {row.c && <p className="text-ink-600 text-sm mt-0.5 font-mono">{row.c}</p>}
            <Link
              href={`/ingredients/${slug}`}
              className="inline-flex items-center gap-1 text-teal-600 hover:text-teal-800 text-xs mt-2 transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              <ExternalLink size={11} /> View full ingredient page
            </Link>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center rounded-lg hover:bg-[#f1eee9] transition-colors flex-shrink-0">
            <X size={18} className="text-ink-700" />
          </button>
        </div>

        {!ing ? (
          <div className="px-6 py-8 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <ConcernBadge level={row.lvl} />
              <FlagBadges flags={row.fl} names={["SVHC", "CMR", "Allergen", "Endocrine", "Baby Caution"]} />
            </div>
            {detail.state === "loading" ? (
              <div className="space-y-3 animate-pulse" aria-label="Loading ingredient details">
                <div className="h-4 bg-[#f1eee9] rounded w-3/4" />
                <div className="h-4 bg-[#f1eee9] rounded w-1/2" />
                <div className="h-20 bg-[#f9f8f7] rounded-2xl" />
              </div>
            ) : (
              <p className="text-[#4a4a4a] text-sm">
                The full safety profile, regulatory status and limits are on the{" "}
                <Link href={`/ingredients/${slug}`} className="text-teal-700 underline">{row.n} page</Link>.
              </p>
            )}
          </div>
        ) : (
        <div className="px-6 py-5 space-y-6">
          {/* Concern + flags */}
          <div className="flex flex-wrap gap-2 items-center">
            <ConcernBadge level={ing.Concern_Level_TCS} />
            <FlagBadge label="SVHC" active={ing.SVHC_Flag?.toLowerCase() === "yes"} />
            <FlagBadge label="CMR" active={!["none", "no", ""].includes(ing.CMR_Flag?.toLowerCase())} />
            <FlagBadge label="Allergen" active={!["none", "no", ""].includes(ing.Allergen_Flag?.toLowerCase())} />
            <FlagBadge label="Endocrine" active={ing.Endocrine_Flag?.toLowerCase() === "yes"} />
            <FlagBadge label="Baby Caution" active={!!ing.Baby_Restriction && !["none", "no", ""].includes(ing.Baby_Restriction.toLowerCase())} />
            {ing.Vegan === "Yes" && (
              <span className="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded border bg-green-50 text-green-700 border-green-200">Vegan</span>
            )}
          </div>

          {/* ID info */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["CAS Number", ing.CAS_Number],
              ["EC Number", ing.EC_Number],
              ["Function", ing.Function],
              ["Category", ing.Category_Name],
              ["Origin", ing.Ingredient_Origin],
              ["Natural Index (ISO 16128)", ing.Natural_ISO16128 ? `${parseFloat(ing.Natural_ISO16128) * 100}%` : null],
            ].filter(([, v]) => v).map(([label, value]) => (
              <div key={label as string}>
                <div className="text-ink-600 text-xs font-normal uppercase tracking-wide mb-0.5">{label}</div>
                <div className="text-[#4a4a4a] font-medium">{value}</div>
              </div>
            ))}
          </div>

          {/* Safety notes */}
          {ing.Key_Safety_Notes && (
            <div className="bg-[#f9f8f7] rounded-2xl p-4">
              <div className="text-ink-700 text-xs font-medium uppercase tracking-wider mb-2">Safety Notes</div>
              <p className="text-[#4a4a4a] text-sm leading-relaxed">{ing.Key_Safety_Notes}</p>
            </div>
          )}

          {/* Regulatory status */}
          <div>
            <div className="text-ink-700 text-xs font-medium uppercase tracking-wider mb-3">Regulatory Status</div>
            <div className="space-y-2">
              {[
                ["European Union", ing.EU_Status, ing.EU_Annex],
                ["India (Drugs & Cosmetics Act)", ing.India_Status, ""],
                ["United States (FDA)", ing.US_FDA_Status, ""],
                ["South Korea (MFDS)", ing.Korea_Status, ""],
              ].map(([market, status, annex]) => (
                <div key={market as string} className="flex items-center justify-between py-2 border-b border-[#e5dfd6] last:border-0">
                  <span className="text-[#4a4a4a] text-sm">{market}</span>
                  <div className="text-right">
                    <DetailStatus status={status as string} />
                    {annex && <div className="text-ink-600 text-[10px] mt-0.5">{annex}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Concentration limits */}
          {(ing.Max_Concentration_EU || ing.Max_Concentration_India) && (
            <div>
              <div className="text-ink-700 text-xs font-medium uppercase tracking-wider mb-3">Concentration Limits</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#f9f8f7] rounded-xl p-3">
                  <div className="text-ink-600 text-xs mb-1">EU Max</div>
                  <div className="text-[#282828] font-medium text-sm">{ing.Max_Concentration_EU || "No limit"}</div>
                </div>
                <div className="bg-[#f9f8f7] rounded-xl p-3">
                  <div className="text-ink-600 text-xs mb-1">India Max</div>
                  <div className="text-[#282828] font-medium text-sm">{ing.Max_Concentration_India || "No limit"}</div>
                </div>
              </div>
            </div>
          )}

          {/* Common products */}
          {ing.Common_Products && (
            <div>
              <div className="text-ink-700 text-xs font-medium uppercase tracking-wider mb-2">Commonly Found In</div>
              <p className="text-[#4a4a4a] text-sm leading-relaxed">{ing.Common_Products}</p>
            </div>
          )}

          {/* Baby restriction */}
          {ing.Baby_Restriction && !["none", "no", ""].includes(ing.Baby_Restriction.toLowerCase()) && (
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
              <div className="text-blue-700 text-xs font-medium uppercase tracking-wider mb-1">Baby / Infant Restriction</div>
              <p className="text-blue-700 text-sm">{ing.Baby_Restriction}</p>
            </div>
          )}

          {/* Source */}
          {ing.Source_Reference && (
            <div className="pt-2 border-t border-[#e5dfd6]">
              <div className="text-ink-600 text-xs font-normal uppercase tracking-wide mb-1">Reference Sources</div>
              <p className="text-ink-700 text-xs leading-relaxed">{ing.Source_Reference}</p>
              <p className="text-ink-600 text-[11px] mt-1">Last updated: {ing.Last_Updated}</p>
            </div>
          )}
        </div>
        )}
      </div>
    </dialog>
  );
}

const CONCERN_FILTERS = ["All", "Low", "Low-Medium", "Medium", "High"];

/* The flag filters, each with the plain-English meaning shown when it is picked. */
const FLAG_FILTERS: { flag: FlagName; label: string; meaning: string }[] = [
  { flag: "Allergen", label: "Allergen", meaning: "Recorded as a possible allergen. It matters most if you already react to it." },
  { flag: "Baby Caution", label: "Baby caution", meaning: "Has a restriction or caution recorded for babies or young children." },
  { flag: "Endocrine", label: "Endocrine", meaning: "Flagged in our records as a possible hormone (endocrine) disruptor." },
  { flag: "CMR", label: "CMR", meaning: "Has a carcinogenic, mutagenic or reproductive-toxicity (CMR) classification recorded. Open the ingredient to see which one." },
  { flag: "SVHC", label: "SVHC", meaning: "On the EU list of Substances of Very High Concern." },
  { flag: "Vegan", label: "Vegan", meaning: "Recorded as vegan." },
];

const PAGE_SIZE = 60;

/** The first role in a "/" separated function, without a bracket the split left open ("Active (Brightening / Pore)" is "Active"). */
function mainRole(f?: string): string {
  const first = f?.split("/")[0].trim() ?? "";
  return first.includes("(") && !first.includes(")") ? first.slice(0, first.indexOf("(")).trim() : first;
}

/** Name matches first (exact, then starting with the text), then everything else in directory order. */
function rank(row: DirectoryRow, q: string): number {
  const n = row.n.toLowerCase();
  const c = row.c?.toLowerCase();
  if (n === q || c === q) return 0;
  if (n.startsWith(q)) return 1;
  if (c?.startsWith(q)) return 2;
  return n.includes(q) || c?.includes(q) ? 3 : 4;
}

const CHIP = "flex-none whitespace-nowrap min-h-11 lg:min-h-[38px] rounded-full border px-4 text-[14px] lg:text-[13px] font-bold transition-colors";
const CHIP_OFF = "bg-white border-[#e5dfd6] text-[#282828] hover:border-[#248179]";
const CHIP_ON = "bg-[#248179] border-[#248179] text-white";
const PAGER = "min-h-[44px] rounded-lg border border-[#e5dfd6] px-4 text-[14px] font-bold text-[#282828] transition-colors hover:border-[#248179] disabled:opacity-40 disabled:hover:border-[#e5dfd6]";
const TH = "text-left py-3 pr-4 text-[11px] font-bold text-ink-700 uppercase tracking-[0.12em]";

export default function IngredientDirectory({ ingredients }: { ingredients: DirectoryRow[] }) {
  const [query, setQuery] = useState("");
  const [concern, setConcern] = useState("All");
  const [flagFilter, setFlagFilter] = useState<FlagName | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<DirectoryRow | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // Typing stays instant while ~2,700 rows are filtered behind it.
  const q = useDeferredValue(query).trim().toLowerCase();

  const filtered = useMemo(() => {
    const hits = ingredients.filter((ing) => {
      const matchQuery = !q ||
        ing.n.toLowerCase().includes(q) ||
        !!ing.c?.toLowerCase().includes(q) ||
        !!ing.cas?.includes(q) ||
        !!ing.f?.toLowerCase().includes(q);
      const matchConcern = concern === "All" || ing.lvl.toLowerCase().startsWith(concern.toLowerCase());
      const matchFlag = !flagFilter || hasFlag(ing.fl, flagFilter);
      return matchQuery && matchConcern && matchFlag;
    });
    return q ? hits.map((row) => ({ row, r: rank(row, q) })).sort((a, b) => a.r - b.r).map((x) => x.row) : hits;
  }, [ingredients, q, concern, flagFilter]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasFilters = !!query || concern !== "All" || !!flagFilter;
  const meaning = FLAG_FILTERS.find((f) => f.flag === flagFilter)?.meaning;

  function resetFilters() {
    setQuery(""); setConcern("All"); setFlagFilter(null); setPage(1);
  }
  function goTo(p: number) {
    setPage(p);
    list.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="bg-white">
      {/* Search: stays in reach while the list scrolls. The filters scroll away, so they never cover a phone screen. */}
      <div className="sticky top-[var(--bar-h)] lg:top-[81px] z-30 bg-white border-b border-[#e5dfd6]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 py-3">
          <div className="relative max-w-[640px]">
            <Search size={18} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-[#248179]" />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Search ingredients by name, CAS number or function"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search, e.g. niacinamide"
              className="w-full h-12 pl-11 pr-12 bg-white border border-[#248179] rounded-xl text-[16px] text-[#282828] placeholder:text-ink-600 outline-none focus:shadow-[0_0_0_4px_rgba(36,129,121,0.25)] transition-shadow"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); setPage(1); }} className="absolute right-0.5 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-ink-700 hover:text-[#282828]">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-5 flex flex-col gap-3">
        <div role="group" aria-labelledby="concern-label" className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap">
          <span id="concern-label" className="flex-none w-auto sm:w-[104px] text-[12px] font-bold text-ink-700">Concern level</span>
          {CONCERN_FILTERS.map((c) => (
            <button key={c} type="button" aria-pressed={concern === c} onClick={() => { setConcern(c); setPage(1); }} className={`${CHIP} ${concern === c ? CHIP_ON : CHIP_OFF}`}>
              {c}
            </button>
          ))}
        </div>
        <div role="group" aria-labelledby="flag-label" className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap">
          <span id="flag-label" className="flex-none w-auto sm:w-[104px] text-[12px] font-bold text-ink-700">Marked as</span>
          {FLAG_FILTERS.map(({ flag, label }) => (
            <button key={flag} type="button" aria-pressed={flagFilter === flag} onClick={() => { setFlagFilter(flagFilter === flag ? null : flag); setPage(1); }} className={`${CHIP} ${flagFilter === flag ? CHIP_ON : CHIP_OFF}`}>
              {label}
            </button>
          ))}
        </div>
        {meaning && <p className="text-[14px] leading-[1.55] text-[#4a4a4a]">{meaning}</p>}
      </div>

      <div ref={list} className="max-w-[1200px] mx-auto px-5 sm:px-8 lg:px-12 pt-5 pb-12 scroll-mt-36">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pb-3 border-b border-[#e5dfd6]">
          <p role="status" className="text-[14px] text-[#4a4a4a]">
            <strong className="text-[#282828]">{filtered.length.toLocaleString("en-IN")}</strong>
            {hasFilters ? ` of ${ingredients.length.toLocaleString("en-IN")}` : ""} ingredients
          </p>
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="tap text-[14px] text-[#248179] underline underline-offset-[3px]">Clear all</button>
          )}
        </div>

        {pageItems.length === 0 ? (
          <div className="py-16 max-w-md">
            <p className="font-display font-light text-[26px] leading-[1.15] text-[#282828]">No ingredient matches that.</p>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#4a4a4a]">Check the spelling against the pack, or try part of the name. Labels use the INCI name, so vitamin E is usually listed as Tocopherol.</p>
          </div>
        ) : (
          <>
            {/* Tablet and up: a table. The name is the button, so a keyboard reaches every row; a click anywhere on the row works too. */}
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="border-b border-[#e5dfd6]">
                  <th scope="col" className={`${TH} w-[32%]`}>Ingredient</th>
                  <th scope="col" className={`${TH} w-[20%]`}>What it does</th>
                  <th scope="col" className={`${TH} w-[14%]`}>Concern</th>
                  <th scope="col" className={`${TH} w-[20%]`}>Marked as</th>
                  <th scope="col" className={`${TH} w-[14%]`}>Rules</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efe9e0]">
                {pageItems.map((ing) => (
                  <tr key={ing.n} onClick={() => setSelected(ing)} className="hover:bg-[#f4faf9] cursor-pointer transition-colors group align-top">
                    <td className="py-3.5 pr-4">
                      <button type="button" aria-haspopup="dialog" onClick={(e) => { e.stopPropagation(); setSelected(ing); }} className="text-left text-[15px] font-bold text-[#282828] group-hover:text-[#248179] transition-colors break-words">
                        {ing.n}
                      </button>
                      {ing.c && <div className="text-ink-600 text-[13px] mt-0.5 line-clamp-1 break-all">{ing.c}</div>}
                    </td>
                    <td className="py-3.5 pr-4 text-[#4a4a4a] text-[13px] leading-relaxed">{mainRole(ing.f)}</td>
                    <td className="py-3.5 pr-4"><ConcernBadge level={ing.lvl} /></td>
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap gap-1"><FlagBadges flags={ing.fl} names={["SVHC", "CMR", "Allergen", "Endocrine", "Vegan", "Baby Caution"]} /></div>
                    </td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-1.5"><span className="text-[11px] text-ink-600 w-8">India</span><StatusCell status={ing.in} /></div>
                      <div className="flex items-center gap-1.5"><span className="text-[11px] text-ink-600 w-8">EU</span><StatusCell status={ing.eu} /></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phone: one tappable row each */}
            <ul className="md:hidden divide-y divide-[#efe9e0]">
              {pageItems.map((ing) => (
                <li key={ing.n}>
                  <button type="button" aria-haspopup="dialog" onClick={() => setSelected(ing)} className="w-full text-left py-3.5 flex items-start justify-between gap-3 active:bg-[#f4faf9]">
                    <span className="min-w-0 flex flex-col gap-1">
                      <span className="text-[15px] font-bold leading-snug text-[#282828] break-words">{ing.n}</span>
                      {ing.f && <span className="text-ink-600 text-[13px] leading-snug">{mainRole(ing.f)}</span>}
                      <span className="flex flex-wrap gap-1 empty:hidden"><FlagBadges flags={ing.fl} names={["SVHC", "CMR", "Allergen", "Endocrine", "Baby Caution"]} /></span>
                    </span>
                    <span className="flex-none"><ConcernBadge level={ing.lvl} /></span>
                  </button>
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <nav aria-label="Ingredient list pages" className="flex items-center justify-between sm:justify-center gap-4 mt-8">
                <button type="button" onClick={() => goTo(page - 1)} disabled={page === 1} className={PAGER}>Previous</button>
                <span className="text-[14px] text-[#4a4a4a] tabular-nums">Page {page} of {totalPages}</span>
                <button type="button" onClick={() => goTo(page + 1)} disabled={page === totalPages} className={PAGER}>Next</button>
              </nav>
            )}
          </>
        )}
      </div>

      {/* Detail panel */}
      {selected && <DetailPanel row={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
