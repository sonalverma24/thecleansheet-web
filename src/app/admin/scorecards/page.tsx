import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { loadResults, MAX_RESULTS, type Audience, type ResultRow, type Results } from "@/lib/scorecards/admin-results";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Scorecard results | The Clean Sheet Admin",
  robots: { index: false, follow: false },
};

const SERIF = { fontFamily: "Cooper BT, Georgia, serif" };
const TABS: { id: Audience; label: string }[] = [{ id: "brand", label: "Brands" }, { id: "shopper", label: "Shoppers" }];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Card({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl bg-white border border-[#b0a8a4]/25 p-5">
      <p className="text-3xl" style={SERIF}>{typeof value === "number" ? value.toLocaleString("en-IN") : value}</p>
      <p className="text-xs mt-1 text-[#555]">{label}</p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-xs text-[#555]">{label}</dt><dd className="mt-0.5 text-sm break-words">{children}</dd></div>;
}

function Result({ row, audience }: { row: ResultRow; audience: Audience }) {
  const brand = audience === "brand";
  return (
    <li className="border-t border-[#b0a8a4]/20 first:border-t-0">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-5 gap-y-1 px-5 py-4 hover:bg-[#e3f1ef]/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#248179]">
          <span className="w-12 text-2xl text-[#1D5550]" style={SERIF}>{row.overall}</span>
          <span className="min-w-0 flex-1 basis-52">
            <span className="block text-sm break-words">{brand ? row.brand : row.email}</span>
            <span className="block text-xs text-[#555] break-words">{brand ? `${row.name}, ${row.email}` : row.tier}</span>
          </span>
          {row.callRequestedAt && <span className="rounded-full bg-[#1D5550] px-3 py-1 text-xs text-white">Asked for a call</span>}
          <span className="text-xs text-[#555]">{when(row.finishedAt)}</span>
        </summary>
        <div className="grid gap-6 bg-[#fafaf9] px-5 py-5 md:grid-cols-[1fr_2fr]">
          <div className="space-y-5">
            <dl className="space-y-3">
              <Fact label="Email"><a className="text-[#1D5550] underline" href={`mailto:${row.email}`}>{row.email}</a></Fact>
              {brand && <Fact label="Phone">{row.phone || "Not given"}</Fact>}
              {brand && <Fact label="Product type">{row.productType}</Fact>}
              {brand && <Fact label="Agreed to further emails">{row.furtherEmails ? "Yes" : "No"}</Fact>}
              {row.callRequestedAt && <Fact label="Asked for a call">{when(row.callRequestedAt)}</Fact>}
              <Fact label="Result">{row.tier}</Fact>
              <Fact label="Came from">{row.source || "Not known"}</Fact>
            </dl>
            <div>
              <h3 className="text-xs text-[#555] mb-2">Score by area</h3>
              <ul className="space-y-2">
                {row.areas.map((a) => (
                  <li key={a.name}>
                    <span className="flex justify-between gap-3 text-sm"><span>{a.name}</span><span>{a.score}</span></span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#dcebe9]" aria-hidden>
                      <span className="block h-full bg-[#248179]" style={{ width: `${a.score}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div>
            <h3 className="text-xs text-[#555] mb-2">Answers</h3>
            <dl className="divide-y divide-[#b0a8a4]/20">
              {row.answers.map((a) => (
                <div key={a.question} className="grid gap-x-5 gap-y-0.5 py-2 text-sm sm:grid-cols-[3fr_2fr]">
                  <dt className="text-[#555]">{a.question}</dt><dd>{a.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </details>
    </li>
  );
}

export default async function ScorecardsAdminPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const admin = await requireAdmin();
  if (!admin.ok) redirect(admin.status === 401 ? "/account" : "/");

  const audience: Audience = (await searchParams).type === "shopper" ? "shopper" : "brand";
  let results: Results | null = null;
  try {
    results = await loadResults(audience);
  } catch (e) {
    console.error("[admin scorecards] results not read", e);
  }
  const rows = results?.rows ?? [];

  return (
    <main className="min-h-screen bg-white text-[#282828]" style={{ fontFamily: "Helvetica, Arial, sans-serif" }}>
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-9">
        <Link href="/admin" className="text-xs text-[#1D5550] hover:underline">Back to admin</Link>
        <h1 className="text-3xl mt-2" style={SERIF}>Scorecard results</h1>

        <nav aria-label="Scorecard" className="mt-6 mb-6 flex gap-2">
          {TABS.map((t) => (
            <Link key={t.id} href={`/admin/scorecards?type=${t.id}`} aria-current={t.id === audience ? "page" : undefined}
              className={`rounded-full border px-5 py-2.5 text-sm ${t.id === audience ? "border-[#1D5550] bg-[#1D5550] text-white" : "border-[#b0a8a4]/50 hover:border-[#1D5550]"}`}>
              {t.label}
            </Link>
          ))}
        </nav>

        {!results ? (
          <p role="alert" className="rounded-2xl border border-[#1D5550] p-5 text-sm">The results couldn’t be loaded. Refresh the page to try again.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              <Card label="Finished scorecards" value={results.finished} />
              <Card label="Different accounts" value={new Set(rows.map((r) => r.userId)).size} />
              {audience === "brand"
                ? <Card label="Asked for a call" value={rows.filter((r) => r.callRequestedAt).length} />
                : <Card label="Average score" value={rows.length ? Math.round(rows.reduce((sum, r) => sum + r.overall, 0) / rows.length) : "–"} />}
              <Card label="Answered, not signed in" value={results.unclaimed} />
            </div>
            {results.finished > rows.length && (
              <p className="mb-4 text-sm text-[#555]">Showing the latest {MAX_RESULTS.toLocaleString("en-IN")}. The other figures count only these.</p>
            )}
            {rows.length === 0 ? (
              <p className="rounded-2xl border border-[#b0a8a4]/25 p-8 text-center text-sm text-[#555]">
                No {audience === "brand" ? "brand" : "shopper"} has finished the scorecard yet.
              </p>
            ) : (
              <ul className="overflow-hidden rounded-2xl border border-[#b0a8a4]/25">
                {rows.map((r) => <Result key={r.id} row={r} audience={audience} />)}
              </ul>
            )}
            <p className="mt-5 text-xs leading-relaxed text-[#555]">
              {audience === "brand"
                ? "Send further emails only to brands that agreed to them. You can always reply to one that asked for a call."
                : "These shoppers asked for their result, not for marketing. Send newsletters only to your subscriber list."}
              {" "}Answers without a sign-in are deleted after about 7 days.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
