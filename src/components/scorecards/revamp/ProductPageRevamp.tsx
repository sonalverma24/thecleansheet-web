/* ────────────────────────────────────────────────────────────────
   THE CLEAN SHEET™ · The product page, revamped (preview only)

   The page answers five questions in order, with the evidence one tap away:
     Answer   the colour, the one plain reason, every claim as a bar, the date
     1        Is it for me?
     2        Why this rating?
     3        How does it work for Indian skin?
     4        How do I use it, and where can I buy it?
     5        Is there a better option?

   DESIGN ONLY: the rating and every fact come from the same page model as the live page (src/lib/pills-page.ts). Nothing here decides or scores.
   Six text sizes: 13, 15, 17, 20, 26 and 34.
──────────────────────────────────────────────────────────────── */

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, TriangleAlert } from "lucide-react";
import type { Brand, ProductScorecard } from "@/data/brands/types";
import type { BuyLink, PillsPageModel } from "@/lib/pills-page";
import { AnalysisProductImage } from "../AnalysisProductImage";
import { analysedOn, categoryOf, HighlightChip } from "../PillsHero";
import { ClaimCheckBody, IngredientsBody, OutsideTests, RegulatoryBody } from "../PillsPage";
import { ProductPageTracking } from "../ProductPageTracking";
import { RatingDot } from "../RatingDot";
import { Chev } from "../pills-ui";
import { MARKER_COLOURS, NEUTRAL_COLOURS, ratingKeyOf } from "../pill-palette";
import type { Alternative } from "./alternatives";
import { answerLine } from "./answer-line";
import { indianSkin } from "./indian-skin";
import { reportHref } from "@/lib/contact-form";
import "../pills-page.css";

const WRAP = "mx-auto w-full max-w-[1120px] px-5 sm:px-10";
const LINE = "border-[#e8e1d6]";
const LINK = "text-[#1d6761] underline underline-offset-4";

/** One of the page's questions: its heading on the left on a wide screen, above on a phone. A hairline, not a box. */
function Question({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-28 border-t ${LINE} py-8 sm:py-12 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-12`}>
      <h2 className="pp-serif mb-5 text-[26px] leading-[1.15] text-[#282828] text-balance lg:mb-0">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A line of the evidence that opens to the full detail. */
function Row({ id, title, line, children }: { id: string; title: string; line: string; children: ReactNode }) {
  return (
    <div id={id} className={`scroll-mt-28 border-b ${LINE} first:border-t`}>
      <details>
        <summary className="pp-sum flex min-h-[44px] items-center justify-between gap-4 py-4">
          <span className="min-w-0">
            <h3 className="text-[17px] font-sans font-semibold leading-[1.35] text-[#282828]">{title}</h3>
            <span className="mt-0.5 block text-[15px] leading-[1.5] text-[#55504d]">{line}</span>
          </span>
          <Chev />
        </summary>
        <div className="flex flex-col gap-3 pb-6 [&_a]:inline-flex [&_a]:min-h-[44px] [&_a]:items-center [&_summary]:min-h-[44px]">{children}</div>
      </details>
    </div>
  );
}

const SEGMENT: Record<string, "y" | "i" | "n" | "u"> = { "Publicly supported": "y", "Ingredient-supported": "i", "Needs proof": "n", "Not publicly supported": "u" };
const ORDER = ["y", "i", "n", "u"] as const;
const SAYS = { y: "supported", i: "backed by ingredients only", n: "need proof", u: "not supported" } as const;

/** Every claim the brand makes, one segment each, best supported first. */
function ClaimBar({ product }: { product: ProductScorecard }) {
  const kinds = (product.claimsCheck ?? []).map((c) => SEGMENT[c.decision] ?? "n");
  if (!kinds.length) return null;
  const flagged = (product.claimsCheck ?? []).filter((c) => c.flag).length;
  const counts = ORDER.map((k) => ({ k, n: kinds.filter((x) => x === k).length })).filter((c) => c.n > 0);
  const words = counts.map((c) => `${c.n} ${c.k === "n" && c.n === 1 ? "needs proof" : SAYS[c.k]}${c.k === "y" && flagged ? ` (${flagged} still ${flagged === 1 ? "needs" : "need"} a report)` : ""}`).join(", ");
  return (
    <a href="#claim-check" className="block no-underline">
      <span className="flex gap-[3px]" role="img" aria-label={`${kinds.length} claims: ${words}`}>
        {counts.flatMap(({ k, n }) => Array.from({ length: n }, (_, i) => <span key={`${k}${i}`} className="pp-seg" data-k={k} style={{ height: 12 }} />))}
      </span>
      <span className="mt-2 block text-[13px] leading-[1.5] text-[#3f3b39]"><strong className="font-semibold">{kinds.length} {kinds.length === 1 ? "claim" : "claims"}:</strong> {words}</span>
    </a>
  );
}

function AnswerCard({ product, model }: { product: ProductScorecard; model: PillsPageModel }) {
  const marker = model.pill.marker;
  const c = marker ? MARKER_COLOURS[marker] : NEUTRAL_COLOURS;
  const { headline, detail } = answerLine(model, product);
  const key = ratingKeyOf(marker);
  const date = analysedOn(product.analyzedAt);
  return (
    <aside aria-label="The Clean Sheet rating" className="flex flex-col gap-5 rounded-[20px] border p-5 sm:p-7" style={{ background: c.soft, borderColor: c.line }}>
      <div>
        <p className="flex items-center gap-3 text-[15px] font-semibold" style={{ color: c.ink }}>
          <RatingDot marker={marker} size={18} decorative />{key.name}<span className="font-normal">{marker ? key.title : "No rating"}</span>
        </p>
        <p className="pp-serif mt-3 text-[26px] leading-[1.22] text-[#282828] text-pretty">{headline}</p>
        {detail && <p className="mt-2 text-[15px] leading-[1.5] text-[#55504d]">{detail}</p>}
      </div>
      {marker && <ClaimBar product={product} />}
      <p className="border-t pt-4 text-[13px] leading-[1.5] text-[#55504d]" style={{ borderColor: c.line }}>
        {["Automated analysis", date, "Brands don\u2019t pay for ratings"].filter(Boolean).join(" · ")}
      </p>
    </aside>
  );
}

function FitList({ title, items, tone }: { title: string; items: string[]; tone: "suits" | "careful" }) {
  if (!items.length) return null;
  const Icon = tone === "suits" ? Check : TriangleAlert;
  return (
    <div>
      <h3 className="text-[17px] font-sans font-semibold text-[#282828]">{title}</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-2.5 text-[15px] leading-[1.5] text-[#282828]">
            <Icon aria-hidden size={17} strokeWidth={2} className="mt-[3px] flex-none" style={{ color: tone === "suits" ? MARKER_COLOURS.green.ring : "#b4632a" }} />{t}
          </li>
        ))}
      </ul>
    </div>
  );
}

const rupees = (t: string | null): number | null => { const m = t?.replace(/,/g, "").match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
/** A price under half the middle one is usually another size or a sample, so it is not shown as this product's price. */
function plausible(links: BuyLink[]): (b: BuyLink) => string | null {
  const all = links.map((b) => rupees(b.price)).filter((n): n is number => n !== null).sort((a, b) => a - b);
  const mid = all[Math.floor(all.length / 2)] ?? 0;
  return (b) => { const n = rupees(b.price); return n !== null && (all.length < 3 || n >= mid / 2) ? b.price : null; };
}

function Shops({ links, date }: { links: BuyLink[]; date: string | null }) {
  const price = plausible(links);
  const linked = links.filter((b) => b.url);
  const rest = links.filter((b) => !b.url);
  if (!links.length) return null;
  return (
    <div>
      <h3 className="text-[17px] font-sans font-semibold text-[#282828]">Where to buy</h3>
      <ul className="mt-2">
        {linked.map((b) => (
          <li key={b.name} className={`border-b ${LINE}`}>
            <a href={b.url!} target="_blank" rel="noopener noreferrer nofollow" className="group flex min-h-[52px] items-center gap-3 text-[15px] text-[#282828] no-underline">
              <span className="flex-1 font-medium group-hover:underline group-hover:underline-offset-4">{b.name}{!b.direct && <span className="font-normal text-[#55504d]"> · search</span>}</span>
              <span>{price(b) ?? <span className="text-[#55504d]">See price</span>}</span>
              <ArrowUpRight aria-hidden size={17} className="text-[#1d6761]" /><span className="sr-only">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      {rest.length > 0 && <p className="mt-3 text-[15px] leading-[1.5] text-[#55504d]">Also seen at {rest.map((b) => `${b.name}${price(b) ? ` (${price(b)})` : ""}`).join(", ")}.</p>}
      {date && <p className="mt-2 text-[13px] text-[#55504d]">Prices as seen on {date}. They may have changed.</p>}
    </div>
  );
}

const firstSentence = (t: string): string => t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t;

/** Answers the page already gives elsewhere are not repeated: the price, the claims, who should be careful, fragrance, the rules and the date. */
const ALREADY_SAID = /cost|does it do what it says|who should be careful|fragrance|allowed in india|how recent/i;

export function ProductPageRevamp({ product, brand, model, slug, alternatives, hrefFor = (s) => `/analysis/${s}` }: { product: ProductScorecard; brand: Brand; model: PillsPageModel; slug: string; alternatives: Alternative[]; hrefFor?: (slug: string) => string }) {
  const medicine = model.decision.key === "medicinal-product";
  const rated = model.pill.marker !== null;
  const date = analysedOn(product.analyzedAt);
  // We could not read this product's page, so advice on using it, whom it suits and how the formula works would rest on something we never saw.
  const unread = model.decision.key === "not-enough-info" && model.decision.gapKind === "acquisition";
  const { suits, careful } = unread ? { suits: [], careful: [] } : model.fit;
  const faq = model.faq.filter((f) => !ALREADY_SAID.test(f.q));
  const safety = model.details?.find((d) => /safety/i.test(d.title));
  const how = unread ? null : model.howToUse;
  const steps = how ? ([["When", how.routine], ["Layering", how.layering], ["What to expect", how.later ?? how.expect]] as const).filter(([, v]) => v) : [];
  const india = medicine || unread ? null : indianSkin(model.fit.india);
  const showSummary = !/couldn't extract the complete details/i.test(product.summary ?? "");

  return (
    <div className="pp min-h-screen bg-white">
      <ProductPageTracking layout="revamp" rating={model.pill.marker ?? "none"} />
      <div className={WRAP}>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 pt-3 text-[13px] text-[#55504d]">
          <Link href="/products" prefetch={false} className="inline-flex min-h-[44px] items-center hover:underline">Products</Link><span aria-hidden>/</span><span>{brand.name}</span>
        </nav>

        {/* The answer */}
        <header className="grid gap-6 pb-9 pt-2 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:items-center lg:gap-14">
          <div className="flex items-center gap-4 sm:gap-7">
            <div className={`relative h-[124px] w-[100px] flex-none overflow-hidden rounded-[18px] border ${LINE} bg-white sm:h-[230px] sm:w-[184px]`}>
              <AnalysisProductImage src={product.image ?? ""} alt={product.productName} />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] text-[#55504d] sm:text-[15px]">{brand.name} · {categoryOf(product).replace(/^./, (s) => s.toUpperCase())}</p>
              <h1 className="pp-serif mt-1 text-[26px] leading-[1.12] text-[#282828] text-balance sm:text-[34px]">{product.productName}</h1>
              {showSummary && product.summary && <p className="mt-4 hidden text-[17px] leading-[1.55] text-[#3f3b39] text-pretty sm:block">{product.summary}</p>}
            </div>
          </div>
          <AnswerCard product={product} model={model} />
          {showSummary && product.summary && <p className="text-[17px] leading-[1.55] text-[#3f3b39] sm:hidden">{product.summary}</p>}
        </header>

        {medicine ? (
          <Question id="fit" title="Why is there no rating?">
            <p className="max-w-[60ch] text-[17px] leading-[1.6] text-[#282828]">We rate cosmetics, not medicines. Ask a doctor or pharmacist whether this is right for you, and follow the medicine&apos;s own label.</p>
          </Question>
        ) : (suits.length > 0 || careful.length > 0) && (
          <Question id="fit" title="Is it for me?">
            <div className="grid gap-8 sm:grid-cols-2 sm:gap-10">
              <FitList title="Good for" items={suits} tone="suits" />
              <FitList title="Be careful if" items={careful} tone="careful" />
            </div>
            {model.highlights.length > 0 && <ul aria-label="At a glance" className="mt-7 flex flex-wrap gap-2">{model.highlights.map((h) => <HighlightChip key={h.label} h={h} />)}</ul>}
            {faq.length > 0 && <div className="mt-7">{faq.map((f, i) => <Row key={f.q} id={`question-${i}`} title={f.q} line={firstSentence(f.a)}><p className="text-[15px] leading-[1.6]">{f.a.slice(firstSentence(f.a).length).trim() || f.a}</p></Row>)}</div>}
          </Question>
        )}

        <Question id="why" title={rated ? "Why this rating?" : "What did we find?"}>
          {rated && (
            <Row id="claim-check" title="Claims" line={model.claimCheck.oneLiner}>
              <ClaimCheckBody product={product} />
              <OutsideTests lines={model.outsideTests ?? []} />
            </Row>
          )}
          <Row id="ingredients" title="Ingredients and safety" line={product.ingredients.length ? `${product.ingredients.length} ingredients. ${safety?.oneLiner ?? ""}`.trim() : "We have no verified ingredient list yet."}>
            <IngredientsBody product={product} keyActives={model.keyActives} concerns={model.ingredientConcerns} nameChecks={model.ingredientNameChecks} otherLists={model.otherLists} />
          </Row>
          {model.regulatoryCheck.panel && <Row id="regulatory-check" title="Rules and limits" line={model.regulatoryCheck.oneLiner}><RegulatoryBody product={product} model={model} /></Row>}
          {model.details && rated && (
            <Row id="details" title="How it did in our five checks" line={["Strong", "Fair", "Concern"].map((w) => [model.details!.filter((d) => d.rating.word === w).length, w] as const).filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(", ")}>
              <ul>
                {model.details.map((d) => (
                  <li key={d.n} className={`border-b ${LINE} py-4 first:pt-0 last:border-b-0 last:pb-0`}>
                    <div className="flex items-center justify-between gap-3"><h4 className="font-sans text-[15px] font-semibold text-[#282828]">{d.title}</h4><span className="pp-rate" data-marker={d.rating.marker ?? "none"}>{d.rating.word}</span></div>
                    <p className="mt-1 text-[15px] leading-[1.55]">{d.oneLiner}</p>
                    {d.body.filter((b) => b !== d.oneLiner).map((b) => <p key={b} className="mt-2 text-[13px] leading-[1.55] text-[#55504d]">{b}</p>)}
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {model.gaps.length > 0 && (
            <Row id="gaps" title="What we couldn't check" line={`${model.gaps.length} ${model.gaps.length === 1 ? "gap" : "gaps"} in the public evidence.`}>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.55]">{model.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            </Row>
          )}
        </Question>

        {india && (
          <Question id="indian-skin" title="How does it work for Indian skin?">
            <p className="max-w-[62ch] text-[17px] leading-[1.6] text-[#282828] text-pretty">{india}</p>
            <p className="mt-3 text-[13px] leading-[1.5] text-[#55504d]">Our reading of the formula for Indian skin and weather. It is not a test on Indian skin.</p>
          </Question>
        )}

        {!medicine && (steps.length > 0 || model.buyLinks.length > 0) && (
          <Question id="use" title={!steps.length ? "Where can I buy it?" : model.buyLinks.length ? "How do I use it, and where can I buy it?" : "How do I use it?"}>
            <div className="grid gap-9 sm:grid-cols-2 sm:gap-10">
              {steps.length > 0 && <div>
                <h3 className="text-[17px] font-sans font-semibold text-[#282828]">How to use it</h3>
                <dl className="mt-3 flex flex-col gap-3 text-[15px] leading-[1.55]">
                  {steps.map(([k, v]) => <div key={k}><dt className="text-[13px] text-[#55504d]">{k}</dt><dd className="text-[#282828]">{v}</dd></div>)}
                  {model.cheatCode && <div className={`border-t ${LINE} pt-3`}><dt className="text-[13px] text-[#55504d]">Good to know</dt><dd className="text-[#282828]">{model.cheatCode.text}</dd></div>}
                </dl>
              </div>}
              <Shops links={model.buyLinks} date={date} />
            </div>
          </Question>
        )}

        {rated && model.pill.marker !== "green" && (
          <Question id="better" title="Is there a better option?">
            {alternatives.length ? (
              <>
                <p className="text-[15px] leading-[1.55] text-[#55504d]">These do the same job and rated higher in the same checks.</p>
                <ul className="mt-2">
                  {alternatives.map((a) => (
                    <li key={a.slug} className={`flex items-center gap-4 border-b ${LINE} py-4`}>
                      <div className={`relative h-[84px] w-[68px] flex-none overflow-hidden rounded-xl border ${LINE} bg-white`}><AnalysisProductImage src={a.image} alt="" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-[13px] text-[#55504d]"><RatingDot marker={a.marker} size={10} decorative />{ratingKeyOf(a.marker).name} · {a.brand}</p>
                        <Link href={hrefFor(a.slug)} className="pp-serif flex min-h-[44px] items-center py-1 text-[20px] leading-[1.25] text-[#282828] no-underline hover:underline hover:underline-offset-4">{a.name}</Link>
                        <Link href={`/compare?items=${encodeURIComponent(slug)},${encodeURIComponent(a.slug)}`} className={`inline-flex min-h-[44px] items-center gap-1.5 text-[15px] ${LINK}`}>Compare the two<ArrowRight aria-hidden size={15} /></Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="text-[17px] leading-[1.6] text-[#282828]">We haven&apos;t rated a product that does the same job any higher yet. <Link href="/products" prefetch={false} className={LINK}>Browse all products</Link></p>}
          </Question>
        )}

        <footer className={`border-t ${LINE} py-8 text-[13px] leading-[1.6] text-[#55504d]`}>
          <p className="max-w-[72ch]">This automated assessment uses public, third-party information. It may be wrong if a source is wrong or we misread it. It is not medical advice.</p>
          <p className="mt-1 flex flex-wrap gap-x-6">
            {[["Report an inaccuracy", reportHref(slug, product.productName)], ["Our standard", "/standard"], ["Terms", "/terms-of-use"]].map(([t, h]) => <Link key={t} href={h} className={`inline-flex min-h-[44px] items-center ${LINK}`}>{t}</Link>)}
          </p>
        </footer>
      </div>
    </div>
  );
}
