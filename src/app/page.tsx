import ConsumerHome from "@/components/home/ConsumerHome";
import Doorway from "@/components/home/Doorway";
import { buildHomeFaqJsonLd, buildHomeFaqs } from "@/components/home/home-faqs";
import { doorwayScript } from "@/lib/doorway";
import { buildShelf, popularChecks } from "@/lib/home-shelf";
import { listRepositoryCatalogueProducts } from "@/lib/product-review-engine";
import { getSiteStats } from "@/lib/site-stats";

// The shelf and the FAQ quote live review / brand / ingredient data; refresh every 5 minutes.
export const revalidate = 300;

export const metadata = {
  alternates: { canonical: "https://thecleansheet.in" },
};

export default async function HomePage() {
  const [stats, tiles] = await Promise.all([getSiteStats(), listRepositoryCatalogueProducts(1000)]);
  const faqs = buildHomeFaqs(stats);
  const cards = buildShelf(tiles);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildHomeFaqJsonLd(faqs)) }}
      />
      <Doorway />
      <script dangerouslySetInnerHTML={{ __html: doorwayScript }} />
      <ConsumerHome popular={popularChecks(cards)} stats={stats} cards={cards} faqs={faqs} />
    </>
  );
}
