import { redirect } from "next/navigation";
import PdfReader from "@/components/guides/PdfReader";
import { ownsGuide } from "@/lib/guide-purchases";
import { LITTLE_LABELS } from "@/lib/paid-guides";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Read Little Labels", robots: { index: false, follow: false } };

/* Buyers only. The PDF route checks the purchase again, so this redirect is a courtesy, not the lock. */
export default async function ReadLittleLabelsPage() {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user || !(await ownsGuide(data.user.id, LITTLE_LABELS.slug))) redirect(LITTLE_LABELS.href);
  const file = `/api/paid-guides/${LITTLE_LABELS.slug}/file`;
  return <PdfReader src={file} downloadHref={`${file}?download=1`} backHref={LITTLE_LABELS.href} title="Little Labels" />;
}
