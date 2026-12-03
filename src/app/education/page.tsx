import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { Reveal, Stagger, Item } from "@/components/motion/Motion";
import LabelHero, { type HeroIndexEntry, type HeroSpotlight, type HeroTab } from "@/components/education/LabelHero";
import { getDirectoryIngredients } from "@/lib/ingredient-directory";
import type { Ingredient } from "@/lib/ingredient-utils";
import NewsletterForm from "@/components/NewsletterForm";
import EducationIndex from "@/components/education/EducationIndex";
import { GraduationCap, CalendarDays } from "lucide-react";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { CLAIMS, CLAIM_GROUPS, STANDARDS_REGISTER } from "@/data/standard";
import { ALL_INGREDIENTS, toSlug } from "@/lib/ingredient-utils";
import { SKIN_TYPE_GUIDES } from "@/lib/skin-guide-downloads";
import { educationSections, type EducationSection, type EducationSectionId } from "@/lib/education-sections";

/* ────────────────────────────────────────────────────────────────
   EDUCATION · one knowledge hub.
   1. Hero, with the five library sections down the right.
   2. How to read a label: an annotated example pack.
   3. The library: a live preview of each section, in the same
      most-content-first order, with a sticky index on wide screens.
   4. Courses & events.
──────────────────────────────────────────────────────────────── */

/* The ingredient count and search index come from the live directory (curated core +
   discovered ingredients in the database), refreshed on the same 5-minute cycle as /ingredients. */
export const revalidate = 300;

export const metadata = {
  alternates: { canonical: "https://thecleansheet.in/education" },
  title: "Education",
  description:
    "Plain-language education on beauty and personal care: how to read a label, an ingredient directory, what claims must prove, the standards behind testing, skin-type guides and analysis from The Clean Sheet.",
};

const TEAL = "#248179";
const INK = "#262525";
const MUTED = "#767373";
const SOFT = "#A7A5A5";
const HAIR = "rgba(40,40,40,0.1)";
const DISPLAY_LIGHT = { fontWeight: 300 } as const;

/* ═══ Section frame ═══ */

function SectionHead({ n, s, intro }: { n: number; s: EducationSection; intro: string }) {
  return (
    <Reveal>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div className="max-w-xl">
          <p className="text-[11px] uppercase tabular-nums" style={{ letterSpacing: "0.14em", color: TEAL }}>
            {String(n).padStart(2, "0")} · {s.count.toLocaleString("en-IN")} {s.unit}
          </p>
          <h2 className="font-display text-[30px] md:text-[40px] leading-[1.08] tracking-[-0.01em] mt-3" style={{ ...DISPLAY_LIGHT, color: INK }}>{s.label}</h2>
          <p className="mt-3 text-[15px] leading-[1.7]" style={{ color: MUTED }}>{intro}</p>
        </div>
        <Link href={s.href} className="group text-[14px] flex-shrink-0 whitespace-nowrap" style={{ color: TEAL }}>
          Open {s.label.toLowerCase()} <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </Reveal>
  );
}

/* ═══ 01 · Ingredients ═══ */

const COMMON_INGREDIENTS = [
  "Niacinamide", "Hyaluronic Acid", "Salicylic Acid", "Retinol", "Ascorbic Acid", "Ceramide NP",
  "Centella Asiatica Extract", "Zinc Oxide", "Panthenol", "Glycerin", "Phenoxyethanol", "Methylparaben",
];

function concernBand(level: string): "low" | "medium" | "high" | "unrated" {
  if (level === "High") return "high";
  if (/medium/i.test(level)) return "medium";
  if (/^low/i.test(level)) return "low";
  return "unrated";
}

const BAND_COLOUR = { low: "#2E9E96", medium: "#d39a2c", high: "#E84940", unrated: "#C2C0C0" } as const;

function IngredientsPreview() {
  const bands = { low: 0, medium: 0, high: 0, unrated: 0 };
  const cats = new Map<string, number>();
  for (const i of ALL_INGREDIENTS) {
    bands[concernBand(i.Concern_Level_TCS)]++;
    if (i.Category_Name) cats.set(i.Category_Name, (cats.get(i.Category_Name) ?? 0) + 1);
  }
  const total = ALL_INGREDIENTS.length;
  const topCats = [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const byName = new Map(ALL_INGREDIENTS.map((i) => [i.INCI_Name, i]));
  const common = COMMON_INGREDIENTS.map((n) => byName.get(n)).filter((i) => i !== undefined);

  return (
    <div className="grid md:grid-cols-5 gap-5">
      <Reveal className="md:col-span-3">
        <div className="rounded-2xl p-6 md:p-7 h-full" style={{ border: `1px solid ${HAIR}` }}>
          <p className="text-[13px]" style={{ color: MUTED }}>Often asked about</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {common.map((i) => (
              <Link
                key={i.INCI_Name}
                href={`/ingredients/${toSlug(i.INCI_Name)}`}
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13.5px] transition-colors hover:bg-[#EDF8F7]"
                style={{ border: `1px solid ${HAIR}`, color: INK }}
              >
                <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: BAND_COLOUR[concernBand(i.Concern_Level_TCS)] }} />
                {i.INCI_Name}
              </Link>
            ))}
          </div>
          <div className="mt-7">
            <p className="text-[13px]" style={{ color: MUTED }}>Our concern rating across the {total.toLocaleString("en-IN")} with full profiles</p>
            <div className="mt-3 flex h-2.5 rounded-full overflow-hidden" role="img" aria-label={`${bands.low} low, ${bands.medium} medium, ${bands.high} high, ${bands.unrated} not rated`}>
              {(["low", "medium", "high", "unrated"] as const).map((b) => (
                <span key={b} style={{ width: `${(bands[b] / total) * 100}%`, background: BAND_COLOUR[b] }} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px]" style={{ color: MUTED }}>
              {(["low", "medium", "high", "unrated"] as const).map((b) => (
                <span key={b} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="w-2 h-2 rounded-full" style={{ background: BAND_COLOUR[b] }} />
                  {b === "unrated" ? "Not rated" : b[0].toUpperCase() + b.slice(1)} <span className="tabular-nums" style={{ color: INK }}>{bands[b]}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
      <Reveal delay={0.08} className="md:col-span-2">
        <Link href="/ingredients" className="group block rounded-2xl p-6 md:p-7 h-full transition-colors" style={{ background: "#F7F7F5" }}>
          <p className="text-[13px]" style={{ color: MUTED }}>What they do</p>
          <ul className="mt-3">
            {topCats.map(([name, n]) => (
              <li key={name} className="flex items-baseline justify-between gap-3 py-2 border-b last:border-b-0" style={{ borderColor: HAIR }}>
                <span className="text-[14px]" style={{ color: INK }}>{name}</span>
                <span className="text-[13px] tabular-nums" style={{ color: SOFT }}>{n}</span>
              </li>
            ))}
          </ul>
          <span className="mt-4 inline-block text-[14px]" style={{ color: TEAL }}>Browse by function <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
        </Link>
      </Reveal>
    </div>
  );
}

/* ═══ Claims library ═══ */

const FEATURED_CLAIMS = ["Clinically proven", "Fragrance-free", "Reef-safe"];

function ClaimsPreview() {
  const groups = CLAIM_GROUPS.map((g) => ({ g, n: CLAIMS.filter((c) => c.group === g).length })).filter((x) => x.n > 0);
  const featured = FEATURED_CLAIMS.map((name) => CLAIMS.find((c) => c.claim.toLowerCase().includes(name.toLowerCase())))
    .filter((c) => c !== undefined);
  const shown = featured.length >= 3 ? featured : [...featured, ...CLAIMS.filter((c) => !featured.includes(c))].slice(0, 3);

  return (
    <>
      <Reveal>
        <div className="flex flex-wrap gap-2 mb-6">
          {groups.map(({ g, n }) => (
            <span key={g} className="rounded-full px-3.5 py-1.5 text-[13px]" style={{ background: "#F7F7F5", color: INK }}>
              {g} <span className="tabular-nums" style={{ color: SOFT }}>{n}</span>
            </span>
          ))}
        </div>
      </Reveal>
      <Stagger className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5" gap={0.07}>
        {shown.map((c) => (
          <Item key={c.id}>
            <Link href="/standard/claims" className="group flex flex-col rounded-2xl p-6 h-full bg-white transition-all hover:-translate-y-1 hover:shadow-lg hover:shadow-teal-900/5" style={{ border: `1px solid ${HAIR}` }}>
              <p className="text-[11px] uppercase" style={{ letterSpacing: "0.08em", color: SOFT }}>{c.group}</p>
              <h3 className="font-display text-[24px] leading-tight mt-2" style={{ ...DISPLAY_LIGHT, color: INK }}>&ldquo;{c.claim}&rdquo;</h3>
              <p className="mt-3 text-[14px] leading-[1.6]" style={{ color: MUTED }}>{c.communicates}</p>
              <div className="mt-5 pt-4 border-t" style={{ borderColor: HAIR }}>
                <p className="text-[11px] uppercase" style={{ letterSpacing: "0.08em", color: TEAL }}>What we need to see</p>
                <p className="mt-1.5 text-[13.5px] leading-[1.6]" style={{ color: INK }}>{c.minEvidence}</p>
              </div>
            </Link>
          </Item>
        ))}
      </Stagger>
    </>
  );
}

/* ═══ Standards register ═══ */

function RegisterPreview() {
  const rows = STANDARDS_REGISTER.slice(0, 6);
  return (
    <Reveal>
      <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${HAIR}` }}>
        <div className="hidden sm:grid grid-cols-[1.1fr_1.4fr_1fr] gap-4 px-6 py-3 text-[11px] uppercase" style={{ letterSpacing: "0.08em", color: SOFT, background: "#F7F7F5" }}>
          <span>Topic</span><span>Standard</span><span>Status</span>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.standard} className="grid sm:grid-cols-[1.1fr_1.4fr_1fr] gap-1 sm:gap-4 px-6 py-4 border-t first:border-t-0 sm:first:border-t" style={{ borderColor: HAIR }}>
              <span className="text-[14.5px]" style={{ color: INK }}>{r.topic}</span>
              <span className="text-[13.5px] tabular-nums" style={{ color: MUTED }}>{r.standard}</span>
              <span className="text-[13px]" style={{ color: /^current/i.test(r.status) ? TEAL : "#b07a16" }}>{r.status}</span>
            </li>
          ))}
        </ul>
        <Link href="/standard/register" className="group flex items-center justify-between px-6 py-4 border-t text-[14px] transition-colors hover:bg-[#F7F7F5]" style={{ borderColor: HAIR, color: TEAL }}>
          <span>See all {STANDARDS_REGISTER.length}, with what each covers and where it stops being enough</span>
          <span aria-hidden className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
      </div>
    </Reveal>
  );
}

/* ═══ Latest reads ═══ */

function ReadsPreview() {
  const [featured, ...rest] = BLOG_POSTS;
  const more = rest.slice(0, 4);
  return (
    <div className="grid lg:grid-cols-[1.25fr_1fr] gap-6">
      <Reveal>
        <Link href={`/blog/${featured.slug}`} className="group block rounded-2xl overflow-hidden h-full" style={{ border: `1px solid ${HAIR}` }}>
          <div className="relative aspect-[16/10] overflow-hidden">
            <Image src={featured.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" sizes="(max-width: 1024px) 100vw, 520px" />
          </div>
          <div className="p-6">
            <p className="text-[11px] uppercase" style={{ letterSpacing: "0.06em", color: TEAL }}>{featured.category} <span style={{ color: SOFT }}>· {featured.readTime}</span></p>
            <h3 className="font-display text-[24px] leading-[1.15] mt-2" style={{ ...DISPLAY_LIGHT, color: INK }}>{featured.title}</h3>
            <p className="mt-2 text-[14px] leading-[1.65] line-clamp-2" style={{ color: MUTED }}>{featured.excerpt}</p>
          </div>
        </Link>
      </Reveal>
      <Stagger className="flex flex-col" gap={0.06}>
        {more.map((p) => (
          <Item key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="group grid grid-cols-[96px_1fr] gap-4 py-4 border-b first:pt-0" style={{ borderColor: HAIR }}>
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <Image src={p.image} alt="" fill className="object-cover transition-transform duration-500 group-hover:scale-[1.05]" sizes="96px" />
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] uppercase" style={{ letterSpacing: "0.06em", color: TEAL }}>{p.category} <span style={{ color: SOFT }}>· {p.readTime}</span></p>
                <h3 className="text-[15.5px] leading-snug mt-1.5 group-hover:underline underline-offset-4 decoration-1" style={{ color: INK }}>{p.title}</h3>
              </div>
            </Link>
          </Item>
        ))}
      </Stagger>
    </div>
  );
}

/* ═══ Downloadable guides ═══ */

function GuidesPreview() {
  return (
    <Stagger className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4" gap={0.06}>
      {SKIN_TYPE_GUIDES.map((g) => (
        <Item key={g.slug}>
          <Link href={`/learn/guides/${g.slug}`} className="group relative flex flex-col rounded-2xl p-6 h-full overflow-hidden bg-white transition-all hover:-translate-y-1 hover:shadow-lg hover:shadow-teal-900/5" style={{ border: `1px solid ${HAIR}` }}>
            <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: g.accent }} />
            <p className="text-[11px] uppercase" style={{ letterSpacing: "0.08em", color: SOFT }}>Skin-type guide</p>
            <h3 className="font-display text-[22px] leading-tight mt-2" style={{ ...DISPLAY_LIGHT, color: INK }}>{g.label}</h3>
            <p className="mt-2 text-[13.5px] leading-[1.6] flex-1" style={{ color: MUTED }}>{g.desc}</p>
            <span className="mt-5 text-[13.5px]" style={{ color: TEAL }}>Read or download <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
          </Link>
        </Item>
      ))}
    </Stagger>
  );
}

const SECTION_BODY: Record<EducationSectionId, { intro: string; body: () => ReactNode }> = {
  ingredients: {
    intro: "Look up what an ingredient does, where it comes from, how each major market regulates it, and our concern rating.",
    body: IngredientsPreview,
  },
  register: {
    intro: "Every standard, test method and rule we rely on, with its current edition, what it covers and where it stops being enough.",
    body: RegisterPreview,
  },
  claims: {
    intro: "What a marketing claim tells you, the evidence it needs, what doesn't count, and the wording that's actually allowed.",
    body: ClaimsPreview,
  },
  reads: {
    intro: "Briefings and analysis on ingredients, regulation, testing and the beauty industry.",
    body: ReadsPreview,
  },
  guides: {
    intro: "Plain-language guides to caring for oily, dry, combination and normal skin. Read them online or keep the PDF.",
    body: GuidesPreview,
  },
};

/* ═══ How to read a label ═══ */

const LABEL_NOTES = [
  { n: 1, title: "Read from the top", body: "Ingredients are listed from most to least. The first few make up most of what's in the bottle, which is usually water and a humectant like glycerin." },
  { n: 2, title: "Find the 1% line", body: "In the EU and many other markets, ingredients at 1% or less can be listed in any order. Phenoxyethanol is capped at 1% in the EU, so what comes after it is a rough guide to what's present in small amounts." },
  { n: 3, title: "Parfum is one word for many", body: "“Parfum” or “Fragrance” can stand for dozens of materials that aren't named. If scent bothers your skin, this is the word to look for." },
  { n: 4, title: "Hold the front to the back", body: "The star of the front label can sit below the 1% line on the back. And every claim on the front needs evidence behind it." },
] as const;

function Marker({ n }: { n: number }) {
  return (
    <sup aria-hidden className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-[10px] font-medium text-white ml-0.5 -translate-y-1" style={{ background: TEAL }}>{n}</sup>
  );
}

function ReadTheLabel() {
  return (
    <section id="read-the-label" className="scroll-mt-24" style={{ background: "#F7F7F5" }}>
      <div className="max-w-[1200px] mx-auto px-4 md:px-16 py-16 md:py-24">
        <Reveal>
          <p className="text-[11px] uppercase" style={{ letterSpacing: "0.14em", color: TEAL }}>Start here</p>
          <h2 className="font-display text-[30px] md:text-[44px] leading-[1.06] tracking-[-0.01em] mt-3 max-w-2xl" style={{ ...DISPLAY_LIGHT, color: INK }}>
            How to read a label in a minute.
          </h2>
          <p className="mt-4 text-[15px] leading-[1.7] max-w-xl" style={{ color: MUTED }}>
            An example pack, front and back. Four things to check before you trust the bottle.
          </p>
        </Reveal>

        <div className="mt-10 grid lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-14 items-start">
          <Reveal>
            <div className="grid sm:grid-cols-[0.8fr_1.2fr] gap-4">
              {/* Front of pack */}
              <div className="rounded-2xl p-6 flex flex-col justify-between min-h-[240px] text-white" style={{ background: "linear-gradient(160deg, #1D5550 0%, #0F2C2A 100%)" }}>
                <p className="text-[10px] uppercase" style={{ letterSpacing: "0.2em", color: "#A8E4DF" }}>Front</p>
                <div>
                  <p className="font-display text-[26px] leading-tight" style={DISPLAY_LIGHT}>Centella<br />Calming Serum</p>
                  <p className="mt-3 text-[12.5px] text-white/80"><span className="whitespace-nowrap">Soothes in 7 days<Marker n={4} /></span></p>
                </div>
                <p className="text-[10.5px] text-white/50">Example product</p>
              </div>
              {/* Back of pack */}
              <div className="rounded-2xl p-6 bg-white" style={{ border: `1px solid ${HAIR}` }}>
                <p className="text-[10px] uppercase" style={{ letterSpacing: "0.2em", color: SOFT }}>Back · Ingredients</p>
                <p className="mt-4 text-[14px] leading-[1.9]" style={{ color: INK }}>
                  <span className="whitespace-nowrap"><span className="rounded px-1" style={{ background: "#D4F2EF" }}>Aqua, Glycerin</span><Marker n={1} /></span>, Niacinamide, Butylene Glycol, Sodium Hyaluronate, Panthenol,{" "}
                  <span className="whitespace-nowrap"><span className="rounded px-1" style={{ background: "#D4F2EF" }}>Phenoxyethanol</span><Marker n={2} /></span>,{" "}
                  <span className="whitespace-nowrap"><span className="rounded px-1" style={{ background: "#FEE3E1" }}>Parfum</span><Marker n={3} /></span>,{" "}
                  <span className="rounded px-1" style={{ background: "#F4FFCC" }}>Centella Asiatica <span className="whitespace-nowrap">Extract</span></span><Marker n={4} />, Ethylhexylglycerin.
                </p>
                <div className="mt-5 pt-4 border-t border-dashed text-[11.5px]" style={{ borderColor: "#C2C0C0", color: SOFT }}>
                  Illustrative list, not a real product.
                </div>
              </div>
            </div>
          </Reveal>

          <Stagger className="flex flex-col" gap={0.07}>
            {LABEL_NOTES.map((note) => (
              <Item key={note.n}>
                <div className="grid grid-cols-[32px_1fr] gap-4 py-5 border-b last:border-b-0" style={{ borderColor: "rgba(40,40,40,0.12)" }}>
                  <span className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] text-white" style={{ background: TEAL }}>{note.n}</span>
                  <div>
                    <h3 className="text-[17px]" style={{ color: INK }}>{note.title}</h3>
                    <p className="mt-1.5 text-[14.5px] leading-[1.65]" style={{ color: MUTED }}>{note.body}</p>
                  </div>
                </div>
              </Item>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

/* ═══ Hero data ═══ */

/* Must match BAND_ORDER in LabelHero (a client module, so its values can't be imported here). */
const BAND_INDEX = { low: 0, medium: 1, high: 2, unrated: 3 } as const;

function heroIndex(directory: Ingredient[]): HeroIndexEntry[] {
  return directory
    .map((i): HeroIndexEntry => [i.INCI_Name, BAND_INDEX[concernBand(i.Concern_Level_TCS)]])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

/** First clause of a regulatory status, short enough for a hero card. */
function shortStatus(s: string): string {
  const first = (s || "").split(/ - |;|\(/)[0].trim();
  if (!first) return "Not listed in our data";
  return first.length > 60 ? `${first.slice(0, 57)}…` : first;
}

const SPOTLIGHT = ["Niacinamide", "Phenoxyethanol", "Salicylic Acid", "Zinc Oxide"];

function heroTabs(sections: EducationSection[]): HeroTab[] {
  const byName = new Map(ALL_INGREDIENTS.map((i) => [i.INCI_Name, i]));
  const spotlight: HeroSpotlight[] = SPOTLIGHT.map((n) => byName.get(n)).filter((i) => i !== undefined).map((i) => ({
    name: i.INCI_Name, slug: toSlug(i.INCI_Name), band: concernBand(i.Concern_Level_TCS),
    fn: i.Function || i.Category_Name, eu: shortStatus(i.EU_Status), india: shortStatus(i.India_Status),
  }));
  const claim = CLAIMS.find((c) => /clinically proven/i.test(c.claim)) ?? CLAIMS[0];
  const post = BLOG_POSTS[0];
  return sections.map((s): HeroTab => {
    const base = { label: s.label, count: s.count, unit: s.unit, href: s.href };
    switch (s.id) {
      case "ingredients": return { id: "ingredients", ...base, spotlight };
      case "register": return { id: "register", ...base, rows: STANDARDS_REGISTER.slice(0, 5).map((r) => ({ topic: r.topic, standard: r.standard })) };
      case "claims": return { id: "claims", ...base, claim: { name: claim.claim, group: claim.group, need: claim.minEvidence, notEnough: claim.doesNotQualify } };
      case "reads": return { id: "reads", ...base, post: { slug: post.slug, title: post.title, category: post.category, readTime: post.readTime, image: post.image } };
      case "guides": return { id: "guides", ...base, guides: SKIN_TYPE_GUIDES.map((g) => ({ slug: g.slug, label: g.label, desc: g.desc, accent: g.accent })) };
    }
  });
}

const PRINCIPLES = [
  { mark: "Aa", title: "Plain language", body: "Every technical term comes with a translation into everyday words." },
  { mark: "↗", title: "Every source linked", body: `All ${STANDARDS_REGISTER.length} standards in the register link to their official source.` },
  { mark: "₹0", title: "Free to read", body: "Everything here is free. Guide downloads need a Google sign-in." },
];

/* ═══ Page ═══ */

export default async function EducationPage() {
  const directory = await getDirectoryIngredients();
  const sections = educationSections(directory.length);

  return (
    <div className="bg-white">
      <LabelHero index={heroIndex(directory)} tabs={heroTabs(sections)} />

      {/* ═══ How we teach ═══ */}
      <section className="border-b" style={{ borderColor: HAIR }}>
        <div className="max-w-[1200px] mx-auto px-4 md:px-16 py-8 md:py-10 grid sm:grid-cols-3 gap-6 sm:gap-10">
          {PRINCIPLES.map((p) => (
            <div key={p.title} className="flex gap-4">
              <span aria-hidden className="mt-1 w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-[13px]" style={{ background: "#EDF8F7", color: TEAL }}>{p.mark}</span>
              <div>
                <h2 className="text-[15.5px]" style={{ color: INK }}>{p.title}</h2>
                <p className="mt-1 text-[13.5px] leading-[1.6]" style={{ color: MUTED }}>{p.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <ReadTheLabel />

      {/* ═══ The library ═══ */}
      <div className="max-w-[1200px] mx-auto px-4 md:px-16 py-16 md:py-24">
        <Reveal>
          <div className="mb-12 md:mb-16 max-w-2xl">
            <p className="text-[11px] uppercase" style={{ letterSpacing: "0.14em", color: TEAL }}>The library</p>
            <h2 className="font-display text-[30px] md:text-[44px] leading-[1.06] tracking-[-0.01em] mt-3" style={{ ...DISPLAY_LIGHT, color: INK }}>
              Everything we check against, in the open.
            </h2>
          </div>
        </Reveal>
        <div className="lg:grid lg:grid-cols-[200px_1fr] lg:gap-14">
          <aside className="hidden lg:block">
            <EducationIndex entries={sections.map(({ id, label, count }) => ({ id, label, count }))} />
          </aside>
          <div className="flex flex-col gap-20 md:gap-24 min-w-0">
            {sections.map((s, i) => {
              const { intro, body: Body } = SECTION_BODY[s.id];
              return (
                <section key={s.id} id={s.id} className="scroll-mt-28">
                  <SectionHead n={i + 1} s={s} intro={intro} />
                  <Body />
                </section>
              );
            })}
          </div>
        </div>
      </div>

      {/* ═══ Courses & events ═══ */}
      <section className="max-w-[1200px] mx-auto px-4 md:px-16 pb-20 md:pb-28">
        <Reveal>
          <div className="mb-8 max-w-2xl">
            <p className="text-[11px] uppercase" style={{ letterSpacing: "0.14em", color: TEAL }}>Go further</p>
            <h2 className="font-display text-[30px] md:text-[44px] leading-[1.06] tracking-[-0.01em] mt-3" style={{ ...DISPLAY_LIGHT, color: INK }}>Learn it properly.</h2>
          </div>
        </Reveal>
        <div className="grid md:grid-cols-2 gap-5">
          <Reveal>
            <Link href="/courses" className="group relative block rounded-[1.75rem] overflow-hidden h-full p-8 md:p-10 min-h-[260px] transition-shadow hover:shadow-xl hover:shadow-teal-900/5" style={{ border: `1px solid ${HAIR}`, background: "linear-gradient(140deg, #EDF8F7 0%, #ffffff 62%)" }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "#24817918", color: TEAL }}><GraduationCap size={22} /></div>
              <h3 className="font-display text-[28px] leading-tight mt-6" style={{ ...DISPLAY_LIGHT, color: INK }}>Courses</h3>
              <p className="mt-3 text-[15px] leading-[1.7] max-w-sm" style={{ color: MUTED }}>Short, plain-language courses on your skin, your products and the evidence behind them.</p>
              <span className="mt-6 inline-block text-[14.5px]" style={{ color: TEAL }}>Browse courses <span aria-hidden className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
            </Link>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="relative rounded-[1.75rem] overflow-hidden h-full p-8 md:p-10 min-h-[260px]" style={{ border: `1px solid ${HAIR}`, background: "linear-gradient(140deg, #FFF2F1 0%, #ffffff 62%)" }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "#fd615818", color: "#E84940" }}><CalendarDays size={22} /></div>
              <div className="flex items-center gap-3 mt-6 flex-wrap">
                <h3 className="font-display text-[28px] leading-tight" style={{ ...DISPLAY_LIGHT, color: INK }}>Events</h3>
                <span className="text-[10px] uppercase px-2.5 py-1 rounded-full" style={{ letterSpacing: "0.08em", background: "#FEE3E1", color: "#B83028" }}>Coming soon</span>
              </div>
              <p className="mt-3 text-[15px] leading-[1.7] max-w-sm" style={{ color: MUTED }}>Workshops and live sessions on reading labels, decoding claims and building an evidence-first routine.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══ Closing call to action ═══ */}
      <section className="relative overflow-hidden" style={{ background: "#0B2422" }}>
        <div aria-hidden className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(46,158,150,0.28), transparent)" }} />
        <div className="relative max-w-[760px] mx-auto px-4 md:px-16 py-20 md:py-28 text-center">
          <Reveal>
            <p className="text-[11px] uppercase" style={{ letterSpacing: "0.16em", color: "#80d5cc" }}>Keep reading labels</p>
            <h2 className="font-display text-[34px] md:text-[52px] leading-[1.04] tracking-[-0.02em] mt-4" style={{ ...DISPLAY_LIGHT, color: "#fff" }}>
              New reads, straight to your inbox.
            </h2>
            <p className="mt-5 text-[16px] leading-[1.7] text-white/70 max-w-lg mx-auto">
              Briefings on ingredients, claims and the rules behind them, when we publish them.
            </p>
            <div className="mt-9">
              <NewsletterForm />
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
