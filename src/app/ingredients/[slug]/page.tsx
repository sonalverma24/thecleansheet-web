import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { INGREDIENT_ALIASES, isSignedOff } from "@/data/ingredient-aliases";
import { ArrowLeft, ArrowRight, CheckCircle2, AlertTriangle, XCircle, FlaskConical, Shield, Globe } from "lucide-react";
import {
  getAllIngredientSlugs, toSlug,
  ALL_INGREDIENTS, concernColor,
} from "@/lib/ingredient-utils";
import { getDirectoryIngredientBySlug, isPlaceholderIngredient } from "@/lib/ingredient-directory";
import { NOINDEX, clipDescription } from "@/lib/seo";
import { getIngredientProducts } from "@/lib/ingredient-product-index";
import { buildIngredientProfile, isNothingRecorded, AUTOMATED_NOTE, type Fact } from "@/lib/ingredient-profile";
import type { ReactNode } from "react";
import { RatingDot } from "@/components/scorecards/RatingDot";

// Core ingredients prebuild; ingredients discovered from scans render on-demand.
export const revalidate = 43200; // 12 hours: saves and admin edits refresh pages straight away
export function generateStaticParams() {
  return getAllIngredientSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ing = await getDirectoryIngredientBySlug(slug, { strict: true });
  if (!ing) return {};

  // The stored level is free text ("Low", "Low-Medium", "Low (at correct pH)", "N/A", or empty for discovered rows). Only a
  // level that actually says high is called high: unknown levels used to fall through to "High concern" in the search snippet.
  const concern = (ing.Concern_Level_TCS ?? "").trim().toLowerCase();
  const safetyLine =
    /^high/.test(concern)
      ? "High concern: flagged for a closer safety look."
      : /medium/.test(concern)
      ? "Use with some caution: restrictions apply."
      : /^low/.test(concern)
      ? "Generally considered safe in cosmetics."
      : "";
  // What it does, in the words searchers use ("what is X used for"). Function is a "/" or ";" separated list.
  const roles = (ing.Function ?? "").split(/[\/;,]/).map((s) => s.trim().split(/\s+/).map((w) => (/^[A-Z]{2,}/.test(w) ? w : w.toLowerCase())).join(" ")).filter(Boolean).slice(0, 2);
  const roleLine = roles.length ? `Used as ${roles.length === 2 ? `${roles[0]} and ${roles[1]}` : roles[0]}. ` : "";

  // Searchers ask "is X safe / bad for skin / side effects"; the title answers that shape. The root template adds the site name.
  const title = `${ing.INCI_Name}: Is It Safe? Uses & Side Effects`;
  const description = clipDescription(`Is ${ing.INCI_Name} safe for skin? ${safetyLine ? `${safetyLine} ` : ""}${roleLine}India, EU & US rules, allergens and limits.`);

  return {
    title,
    description,
    keywords: [
      `${ing.INCI_Name} safe`, `${ing.INCI_Name} skincare`, `${ing.INCI_Name} India`,
      `is ${ing.INCI_Name} safe`, `${ing.INCI_Name} side effects`,
      ing.Chemical_Name, `${ing.Category_Name} ingredients`, "INCI ingredient safety",
      "cosmetic ingredient checker India",
    ].filter(Boolean),
    // Canonical slug is derived from the INCI name (what the directory and sitemap
    // link to), so a discovered ingredient reachable under its stored DB slug too
    // still has exactly one canonical URL.
    alternates: { canonical: `https://thecleansheet.in/ingredients/${toSlug(ing.INCI_Name)}` },
    // Stub profiles (discovered from a scan, not yet enriched) are thin: keep them
    // out of the index until they have real content.
    ...(isPlaceholderIngredient(ing) ? { robots: NOINDEX } : {}),
    openGraph: {
      title: `${ing.INCI_Name}, Is it Safe? | The Clean Sheet™`,
      description,
      url: `https://thecleansheet.in/ingredients/${toSlug(ing.INCI_Name)}`,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `${ing.INCI_Name}, Is it Safe?`,
      description,
    },
  };
}

function StatusIcon({ status }: { status: string }) {
  const s = status?.toLowerCase();
  if (s === "permitted" || s === "approved")
    return <CheckCircle2 size={15} className="text-green-600 flex-shrink-0" />;
  if (s === "banned" || s === "prohibited")
    return <XCircle size={15} className="text-red-600 flex-shrink-0" />;
  return <AlertTriangle size={15} className="text-amber-600 flex-shrink-0" />;
}

function FlagBadge({ value, label }: { value: string; label: string }) {
  if (isNothingRecorded(value)) return null;
  return (
    <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 border border-red-200 text-xs font-medium px-2.5 py-1 rounded-full">
      <AlertTriangle size={11} /> {label}: {value}
    </span>
  );
}

function FactList({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid sm:grid-cols-[minmax(0,11rem)_1fr] gap-x-4 gap-y-2.5 text-sm">
      {facts.map((f) => (
        <div key={f.label} className="sm:contents">
          <dt className="text-ink-600">{f.label}</dt>
          <dd className="text-ink-800">{f.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="border border-ink-100 rounded-2xl p-5 sm:p-6">
      <h2 className="text-lg font-medium text-ink-900 mb-4 flex items-center gap-2">{icon}{title}</h2>
      {children}
    </section>
  );
}

export default async function IngredientDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ing = await getDirectoryIngredientBySlug(slug, { strict: true });
  if (!ing) {
    // A reviewed synonym ("ci-77891" for Titanium Dioxide) gets a 308 to its row's page instead of a 404: people search the
    // colour-index and systematic names. Only signed-off aliases whose target page exists.
    const alias = INGREDIENT_ALIASES.find((a) => isSignedOff(a) && toSlug(a.alias) === slug);
    const target = alias ? toSlug(alias.target) : null;
    if (target && target !== slug && (await getDirectoryIngredientBySlug(target))) permanentRedirect(`/ingredients/${target}`);
    notFound();
  }

  const concern = concernColor(ing.Concern_Level_TCS);

  // Related: same category (a discovered row has no category code, so it gets none rather than every uncoded row).
  const related = ing.Category_Code
    ? ALL_INGREDIENTS.filter((i) => i.Category_Code === ing.Category_Code && i.INCI_Name !== ing.INCI_Name).slice(0, 6)
    : [];

  // Analysed products whose INCI list contains this ingredient, and the counts over all of them.
  const { products: productsWithIngredient, summary } = await getIngredientProducts(slug);

  // Every sentence below comes from a stored field: see src/lib/ingredient-profile.ts.
  const profile = buildIngredientProfile(ing, { summary, products: productsWithIngredient });
  const { faqs } = profile;
  const name = ing.INCI_Name;
  const flags = [
    !isNothingRecorded(ing.CMR_Flag), !isNothingRecorded(ing.Allergen_Flag), ing.Endocrine_Flag === "Yes",
    ing.SVHC_Flag === "Yes", !isNothingRecorded(ing.IARC_Group),
  ].some(Boolean);
  const url = `https://thecleansheet.in/ingredients/${toSlug(name)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://thecleansheet.in" },
          { "@type": "ListItem", position: 2, name: "Ingredient Directory", item: "https://thecleansheet.in/ingredients" },
          { "@type": "ListItem", position: 3, name, item: url },
        ],
      },
      {
        "@type": "ChemicalSubstance",
        name,
        alternateName: [ing.Chemical_Name, ing.CAS_Number].filter(Boolean),
        description: profile.whatItIs.lead.join(" ") || ing.Key_Safety_Notes,
        identifier: ing.CAS_Number || undefined,
        url,
        mainEntityOfPage: url,
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map(({ q, a }) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };

  return (
    <div className="bg-white min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ── Header band ── */}
      <div className="bg-teal-950 pt-10 pb-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <Link
            href="/ingredients"
            className="inline-flex items-center gap-2 text-teal-300 hover:text-white text-sm mb-6 transition-colors"
          >
            <ArrowLeft size={14} /> Ingredient Directory
          </Link>

          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-teal-400 mb-5">
            <Link href="/" className="hover:text-teal-200 transition-colors">Home</Link>
            <span>/</span>
            <Link href="/ingredients" className="hover:text-teal-200 transition-colors">Ingredients</Link>
            <span>/</span>
            <span className="text-teal-200">{ing.INCI_Name}</span>
          </nav>

          <div className="flex flex-wrap items-start gap-4 mb-4">
            <span className={`inline-flex items-center gap-1.5 border text-sm font-medium px-3 py-1.5 rounded-full ${concern.badge}`}>
              <span className={`w-2 h-2 rounded-full ${concern.dot}`} />
              {concern.label}
            </span>
            {ing.Vegan === "Yes" && (
              <span className="inline-flex items-center gap-1 bg-green-100 text-green-800 border border-green-200 text-xs px-2.5 py-1 rounded-full">
                Vegan
              </span>
            )}
            {ing.TCS_Evaluator_Flag === "Yes" && (
              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-200 text-xs px-2.5 py-1 rounded-full">
                <AlertTriangle size={11} /> Evaluator Flag
              </span>
            )}
          </div>

          <h1 className="text-3xl sm:text-4xl font-medium text-white tracking-tight mb-2 break-words">
            {ing.INCI_Name}
          </h1>
          {ing.Chemical_Name && (
            <p className="text-teal-300 text-lg">{ing.Chemical_Name}</p>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        {/* grid-cols-1 + min-w-0: without them the column grows to its widest content and the cards run off a phone screen. */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* ── Main column ── */}
          <div className="min-w-0 lg:col-span-2 space-y-8">

            {/* Flags alert: only when a flag actually records something (a stored "No" or "None identified" is not a flag) */}
            {flags && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-red-700 font-medium mb-3">
                  <AlertTriangle size={16} /> Safety Flags
                </div>
                <div className="flex flex-wrap gap-2">
                  <FlagBadge value={ing.CMR_Flag} label="CMR" />
                  <FlagBadge value={ing.Allergen_Flag} label="Allergen" />
                  {ing.Endocrine_Flag === "Yes" && (
                    <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 border border-red-200 text-xs font-medium px-2.5 py-1 rounded-full">
                      <AlertTriangle size={11} /> Endocrine Disruptor
                    </span>
                  )}
                  {ing.SVHC_Flag === "Yes" && (
                    <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 border border-red-200 text-xs font-medium px-2.5 py-1 rounded-full">
                      <AlertTriangle size={11} /> SVHC (EU)
                    </span>
                  )}
                  <FlagBadge value={ing.IARC_Group ?? ""} label="IARC" />
                </div>
              </div>
            )}

            {profile.automated && (
              <p className="text-sm text-amber-800 bg-amber-50 border border-amber-100 rounded-xl p-3">{AUTOMATED_NOTE}</p>
            )}

            {/* What it is */}
            <Section title={`What is ${name}?`} icon={<FlaskConical size={18} className="text-teal-600" />}>
              {profile.whatItIs.lead.length > 0 && (
                <div className="space-y-2 text-ink-700 leading-relaxed mb-5">
                  {profile.whatItIs.lead.map((t) => <p key={t}>{t}</p>)}
                </div>
              )}
              {profile.whatItIs.facts.length > 0 && <FactList facts={profile.whatItIs.facts} />}
            </Section>

            {/* Is it safe? */}
            <Section title={`Is ${name} safe?`} icon={<Shield size={18} className="text-teal-600" />}>
              <div className="space-y-2 text-ink-700 leading-relaxed">
                {profile.safety.lead.map((t) => <p key={t}>{t}</p>)}
              </div>
              {profile.safety.hazards.length > 0 && (
                <>
                  <h3 className="text-sm font-medium text-ink-700 mt-5 mb-3">Hazard classifications in our record</h3>
                  <FactList facts={profile.safety.hazards} />
                </>
              )}
            </Section>

            {/* Who should take care */}
            {profile.takeCare.length > 0 && (
              <Section title={`Who should take care with ${name}?`} icon={<AlertTriangle size={18} className="text-amber-600" />}>
                <FactList facts={profile.takeCare} />
              </Section>
            )}

            {/* Rules by market */}
            {(profile.rules.rows.length > 0 || profile.rules.notes.length > 0) && (
              <Section title={`Rules for ${name} in India, the EU, the US and Korea`} icon={<Globe size={18} className="text-teal-600" />}>
                {profile.rules.rows.length > 0 && (
                  <div className="overflow-x-auto -mx-1">
                    <table className="w-full text-sm max-sm:block [&_tbody]:max-sm:block">
                      <thead className="max-sm:sr-only">
                        <tr className="text-left text-xs text-ink-600 uppercase tracking-wider">
                          <th className="font-normal pb-2 px-1">Market</th>
                          <th className="font-normal pb-2 px-1">Status</th>
                          <th className="font-normal pb-2 px-1">Maximum concentration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {profile.rules.rows.map((r) => (
                          <tr key={r.market} className="border-t border-ink-100 align-top max-sm:block max-sm:py-3">
                            <td className="py-2.5 px-1 text-ink-700 whitespace-nowrap max-sm:block max-sm:py-0 max-sm:font-bold">
                              <span className="inline-flex items-center gap-1.5"><StatusIcon status={r.status} />{r.market}</span>
                            </td>
                            <td className="py-2.5 px-1 text-ink-800 max-sm:block max-sm:py-0 max-sm:mt-1">{r.status}</td>
                            <td className={`py-2.5 px-1 text-ink-700 max-sm:py-0 max-sm:mt-1 ${r.limit ? "max-sm:block" : "max-sm:hidden"}`}><span className="sm:hidden">Maximum: </span>{r.limit || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {profile.rules.notes.map((t) => <p key={t} className="text-sm text-ink-600 mt-3">{t}</p>)}
              </Section>
            )}

            {/* FAQ section */}
            {faqs.length > 0 && (
              <div className="border border-ink-100 rounded-2xl p-5 sm:p-6">
                <h2 className="text-lg font-medium text-ink-900 mb-5">Frequently Asked Questions</h2>
                <div className="space-y-5">
                  {faqs.map(({ q, a }, i) => (
                    <div key={i} className="border-b border-ink-50 last:border-0 pb-5 last:pb-0">
                      <h3 className="font-medium text-ink-900 mb-2">{q}</h3>
                      <p className="text-ink-600 leading-relaxed text-sm">{a}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sources */}
            {(profile.sources.refs.length > 0 || profile.sources.notes || profile.sources.updated) && (
              <div className="text-sm text-ink-600 border-t border-ink-100 pt-5">
                <h2 className="text-sm font-medium text-ink-700 uppercase tracking-wider mb-2">Sources for this profile</h2>
                {profile.sources.refs.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 mb-2">
                    {profile.sources.refs.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
                {profile.sources.notes && <p className="mb-1">{profile.sources.notes}</p>}
                {profile.sources.updated && <p>Last updated: {profile.sources.updated}</p>}
              </div>
            )}

          </div>

          {/* ── Sidebar ── */}
          <div className="space-y-5">

            {/* Quick stats card */}
            <div className="bg-teal-950 rounded-2xl p-5 text-white">
              <div className="text-xs text-teal-300 uppercase tracking-wider mb-4">TCS Assessment</div>
              <div className={`inline-flex items-center gap-2 border text-sm font-medium px-3 py-1.5 rounded-full mb-4 ${concern.badge}`}>
                <span className={`w-2 h-2 rounded-full ${concern.dot}`} />
                {concern.label}
              </div>
              {profile.sources.confidence && (
                <div className="mt-3 border-t border-teal-800 pt-3">
                  <div className="text-xs text-teal-400 uppercase tracking-wider mb-1">Data Confidence</div>
                  <div className="text-sm text-teal-200 font-medium">{profile.sources.confidence}</div>
                </div>
              )}
              <div className="text-xs text-teal-400 mt-3">
                {profile.automated
                  ? AUTOMATED_NOTE
                  : "Based on the regulatory and safety sources listed under \u201cSources for this profile\u201d."}
              </div>
            </div>

            {/* CTA */}
            <div className="bg-teal-50 border border-teal-100 rounded-2xl p-5">
              <p className="text-sm text-teal-800 mb-3">
                Want to check if your product contains {ing.INCI_Name}?
              </p>
              <Link
                href="/products"
                className="flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors w-full"
              >
                Analyse a Product <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* Products containing this ingredient */}
        {productsWithIngredient.length > 0 && (
          <div className="mt-12 border-t border-ink-100 pt-10">
            <h2 className="text-xl font-medium text-ink-900 mb-1">
              Products containing {ing.INCI_Name}
            </h2>
            <p className="text-sm text-ink-600 mb-5">
              {profile.products}
              {summary.total > productsWithIngredient.length && ` The ${productsWithIngredient.length} most recent are below.`}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {productsWithIngredient.map((p) => {
                return (
                  <Link
                    key={p.productSlug}
                    href={`/analysis/${p.productSlug}`}
                    className="border border-ink-100 hover:border-teal-200 rounded-xl p-4 flex items-center justify-between group transition-all hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink-900 group-hover:text-teal-700 transition-colors truncate">
                        {p.productName}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-ink-600">{p.brandName}</span>
                        <RatingDot marker={p.marker} size={11} />
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-ink-300 group-hover:text-teal-500 transition-colors flex-shrink-0 ml-2" />
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Related ingredients */}
        {related.length > 0 && (
          <div className="mt-12 border-t border-ink-100 pt-10">
            <h2 className="text-xl font-medium text-ink-900 mb-5">
              More {ing.Category_Name} Ingredients
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {related.map((r) => {
                const rc = concernColor(r.Concern_Level_TCS);
                return (
                  <Link
                    key={r.INCI_Name}
                    href={`/ingredients/${toSlug(r.INCI_Name)}`}
                    className="border border-ink-100 hover:border-teal-200 rounded-xl p-4 flex items-center justify-between group transition-all hover:shadow-md"
                  >
                    <div>
                      <div className="text-sm font-medium text-ink-900 group-hover:text-teal-700 transition-colors">
                        {r.INCI_Name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className={`w-1.5 h-1.5 rounded-full ${rc.dot}`} />
                        <span className="text-xs text-ink-600">{rc.label}</span>
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-ink-300 group-hover:text-teal-500 transition-colors flex-shrink-0" />
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
