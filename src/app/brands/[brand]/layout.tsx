import { notFound } from "next/navigation";
import { getBrandDirectoryCached } from "@/lib/brand-directory";

/* Status gate: a brand with no analysed products must answer HTTP 404. The page segment has a loading.tsx, so a notFound()
   in page.tsx comes after the response has started with 200 and Google records a "Soft 404". A layout renders outside its
   own segment's loading boundary, so the check here runs before anything streams. See src/app/analysis/[slug]/layout.tsx. */
export default async function BrandLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ brand: string }>;
}) {
  const { brand } = await params;
  if (!(await getBrandDirectoryCached()).some((b) => b.slug === brand)) notFound();
  return children;
}
