import { notFound } from "next/navigation";
import { getProductBySlug } from "@/data/brands";

/* Status gate: an unknown catalogue product answers HTTP 404 before the loading.tsx boundary starts streaming a 200.
   See src/app/brands/[brand]/layout.tsx. */
export default async function CatalogueProductLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ brand: string; product: string }>;
}) {
  const { brand, product } = await params;
  if (!getProductBySlug(brand, product)) notFound();
  return children;
}
