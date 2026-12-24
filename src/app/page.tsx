import ConsumerHome from "@/components/home/ConsumerHome";
import Doorway from "@/components/home/Doorway";
import { buildHomeFaqJsonLd, buildHomeFaqs } from "@/components/home/home-faqs";
import { doorwayScript } from "@/lib/doorway";
import { buildShelf, popularChecks } from "@/lib/home-shelf";
import { listRepositoryCatalogueProducts } from "@/lib/product-review-engine";
import { getSiteStats } from "@/lib/site-stats";

// The shelf and the FAQ quote live review / brand / ingredient data; refresh every 5 minutes.
export const revalidate = 43200; // 12 hours: saves and admin edits refresh pages straight away

export const metadata = {
  alternates: { canonical: "https://thecleansheet.in" },
};

export default async function HomePage() {
  const [stats, tiles] = await Promise.all([getSiteStats(), listRepositoryCatalogueProducts(1000)]);
  const faqs = buildHomeFaqs(stats);
  const cards = buildShelf(tiles);
  // Dates only, for "since your last visit". Someone away longer than the newest 100 sees 100.
  const times = tiles.map((t) => Date.parse(t.analyzedAt)).filter((t) => t > 0).sort((a, b) => b - a).slice(0, 100);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildHomeFaqJsonLd(faqs)) }}
      />
      <Doorway />
      <script dangerouslySetInnerHTML={{ __html: doorwayScript }} />
      <ConsumerHome popular={popularChecks(cards)} stats={stats} cards={cards} faqs={faqs} times={times} />
    </>
  );
}
