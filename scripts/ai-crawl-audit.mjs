/**
 * Daily public-delivery test. No credentials or dependencies; Node 22+.
 * node scripts/ai-crawl-audit.mjs [--base https://thecleansheet.in]
 *     [--canonical-origin https://thecleansheet.in] [--sample 10]
 *     [--all-bots] [--json ai-crawl-report.json]
 *
 * Sends the named user-agent strings from this runner. This detects common
 * robots/HTTP/rendering failures, not access by the crawler's real IP range.
 */
import { writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const arg = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const base = new URL(arg("--base", "https://thecleansheet.in")).origin;
const canonicalOrigin = new URL(arg("--canonical-origin", "https://thecleansheet.in")).origin;
const sample = Number(arg("--sample", "0"));
const allBots = args.includes("--all-bots");
const output = arg("--json", "ai-crawl-report.json");
const bots = ["OAI-SearchBot", "Googlebot", "Bingbot", "PerplexityBot", "Claude-SearchBot"];
const primary = bots[0];
const report = { base, canonicalOrigin, generatedAt: new Date().toISOString(), sample, allBots, checks: {}, issues: [] };
const issue = (code, path, detail) => report.issues.push({ code, path, detail });

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'");
const attr = (tag, name) => decode(tag.match(new RegExp("\\b" + name + "\\s*=\\s*[\"']([^\"']*)[\"']", "i"))?.[1] ?? "");
const paths = (html, pattern) => [...html.matchAll(pattern)].map((m) => decode(m[1]));
const asPath = (url) => {
  try {
    const u = new URL(url, base);
    return [base, canonicalOrigin].includes(u.origin) ? u.pathname + u.search : null;
  } catch { return null; }
};
const locs = (xml) => paths(xml, /<loc>\s*([^<]+?)\s*<\/loc>/gi);
const anchors = (html) => new Set(paths(html, /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi).map(asPath).filter(Boolean));
const unique = (items) => [...new Set(items)];
const analysisPath = (p) => /^\/analysis\/[^/]+$/.test(p ?? "");
async function get(path, bot = primary) {
  const response = await fetch(new URL(path, base), {
    redirect: "manual", signal: AbortSignal.timeout(25000),
    headers: { "User-Agent": bot + " TheCleanSheet-CrawlAudit/1.0", Accept: "*/*" },
  });
  return { response, text: await response.text() };
}
async function read(path, bot = primary) {
  const { response, text } = await get(path, bot);
  if (response.status !== 200) throw new Error(path + " -> HTTP " + response.status);
  return text;
}

/** robots.txt: choose the most specific matching user-agent group(s);
 * among matching paths the longest rule wins, with Allow winning ties. */
function parseRobots(txt) {
  const groups = [];
  let group = null;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().toLowerCase(), value = m[2].trim();
    if (key === "user-agent") {
      if (!group || group.rules.length) { group = { agents: [], rules: [] }; groups.push(group); }
      group.agents.push(value.toLowerCase());
    } else if (group && (key === "allow" || key === "disallow")) {
      // An empty Disallow allows everything; retain the end-of-group marker.
      group.rules.push({ allow: key === "allow", path: value });
    }
  }
  return groups;
}
function robotsAllowed(groups, bot, path) {
  const matches = groups.flatMap((g) => g.agents.filter((a) => a === "*" || bot.toLowerCase().includes(a)).map((a) => ({ g, size: a === "*" ? 0 : a.length })));
  const size = Math.max(-1, ...matches.map((m) => m.size));
  const rules = matches.filter((m) => m.size === size).flatMap((m) => m.g.rules).filter((r) => r.path);
  const applicable = rules.filter((r) => {
    const p = r.path.endsWith("$") ? r.path.slice(0, -1) : r.path;
    const regex = p.split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*");
    return new RegExp("^" + regex + (r.path.endsWith("$") ? "$" : "")).test(path);
  }).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return applicable[0]?.allow !== false;
}
async function pool(items, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (i < items.length) { const item = items[i++]; await fn(item); }
  }));
}
function choose(items, n) {
  if (!n || items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * items.length / n)]);
}
async function auditHtml(path, bot) {
  try {
    const { response, text: html } = await get(path, bot);
    if (response.status !== 200) { issue("HTML_HTTP", path, bot + ": HTTP " + response.status); return; }
    if (!response.headers.get("content-type")?.includes("text/html")) issue("HTML_TYPE", path, bot);
    const head = html.split(/<\/head>/i)[0];
    const canonical = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((tag) => attr(tag, "rel").toLowerCase() === "canonical");
    if (!canonical || attr(canonical, "href") !== canonicalOrigin + path) issue("CANONICAL", path, bot + ": canonical absent/incorrect in head");
    const robots = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0])
      .filter((t) => ["robots", bot.toLowerCase()].includes(attr(t, "name").toLowerCase())).map((t) => attr(t, "content")).join(" ");
    if (/\b(?:noindex|none)\b/i.test(robots + " " + response.headers.get("x-robots-tag"))) issue("NOINDEX", path, bot);
    // Strip executable payloads, styles, and templates; review findings must
    // be available as HTML text without executing JavaScript.
    const body = html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
    const content = body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    if (!/<h1\b[^>]*>[\s\S]+?<\/h1>/i.test(body) || content.length < 500 ||
        !/\b(?:ingredients?|INCI)\b/i.test(content) || !/\bclaims?\b/i.test(content)) {
      issue("RAW_HTML_CONTENT", path, bot + ": missing heading or analysis content in HTML");
    }
  } catch (e) { issue("HTML_FETCH", path, bot + ": " + e.message); }
}
async function auditText(path) {
  try {
    const { response, text } = await get(path + "/text");
    if (response.status !== 200 || !response.headers.get("content-type")?.includes("text/plain")) {
      issue("TEXT_HTTP", path, "HTTP " + response.status + " or non-text response"); return;
    }
    if (!text.includes("URL: " + canonicalOrigin + path) ||
        !response.headers.get("link")?.includes("<" + canonicalOrigin + path + '>; rel="canonical"')) issue("TEXT_CANONICAL", path, "canonical citation missing");
    if (text.length < 250 || !/\bingredient/i.test(text) || !/\bclaim/i.test(text)) issue("TEXT_INCOMPLETE", path, "missing ingredient or claim findings");
  } catch (e) { issue("TEXT_FETCH", path, e.message); }
}
async function main() {
  const [robotsTxt, xml, directoryHtml, llms, feed, brandsXml] = await Promise.all([
    read("/robots.txt"), read("/sitemaps/reviews.xml"), read("/products/all"),
    read("/llms.txt"), read("/llms-full.txt"), read("/sitemaps/brands.xml"),
  ]);
  const rawSitemap = locs(xml);
  const sitemap = unique(rawSitemap.map(asPath).filter(analysisPath));
  if (!rawSitemap.length || !sitemap.length) throw new Error("Review sitemap is empty or unreadable");
  if (rawSitemap.length !== sitemap.length) issue("SITEMAP_INVALID", "/sitemaps/reviews.xml", "duplicate, foreign, or non-analysis URLs");
  for (const url of rawSitemap) if (!url.startsWith(canonicalOrigin + "/analysis/")) issue("SITEMAP_ORIGIN", url, "noncanonical origin");
  const feedPaths = paths(feed, /^URL:\s*(\S+)\s*$/gm).map(asPath).filter(analysisPath);
  const feedTexts = new Set(paths(feed, /^Text:\s*(\S+)\s*$/gm).map(asPath));
  const feedSet = new Set(feedPaths), sitemapSet = new Set(sitemap);
  const directory = anchors(directoryHtml);
  if (!llms.includes(canonicalOrigin + "/llms-full.txt")) issue("FEED_UNDISCOVERABLE", "/llms.txt", "no live-feed link");
  if (feedSet.size !== feedPaths.length) issue("FEED_DUPLICATE", "/llms-full.txt", "repeated analysis URLs");
  for (const path of feedSet) if (!sitemapSet.has(path)) issue("FEED_NOT_IN_SITEMAP", path, "check eligibility/cache lag");
  for (const path of sitemap) {
    if (!feedSet.has(path) || !feedTexts.has(path + "/text")) issue("FEED_MISSING", path, "canonical or text feed entry missing");
    if (!directory.has(path)) issue("DIRECTORY_MISSING", path, "no plain HTML directory link");
  }
  for (const path of directory) if (analysisPath(path) && !sitemapSet.has(path)) issue("DIRECTORY_NOT_IN_SITEMAP", path, "check eligibility/cache lag");
  const robots = parseRobots(robotsTxt);
  if (!robots.length) issue("ROBOTS_INVALID", "/robots.txt", "no user-agent groups");
  for (const bot of bots) {
    for (const path of ["/products/all", "/llms.txt", "/llms-full.txt", ...sitemap, ...sitemap.map((p) => p + "/text")]) {
      if (!robotsAllowed(robots, bot, path)) issue("ROBOTS_BLOCK", path, bot);
    }
  }
  // Actual brand pages provide a second discovery path independent of the
  // dedicated directory. Report missing links; do not assume client filters.
  const brandLinks = new Set();
  const brandPaths = unique(locs(brandsXml).map(asPath).filter((p) => /^\/brands\/[^/]+$/.test(p ?? "")));
  await pool(brandPaths, async (p) => {
    try { for (const link of anchors(await read(p))) if (analysisPath(link)) brandLinks.add(link); }
    catch (e) { issue("BRAND_FETCH", p, e.message); }
  });
  for (const p of sitemap) if (!brandLinks.has(p)) issue("BRAND_LINK_MISSING", p, "no server HTML link found on a listed brand page");
  const targets = choose(sitemap, sample);
  await pool(targets, async (path) => {
    await auditHtml(path, primary);
    await auditText(path);
  });
  const secondaryTargets = allBots ? targets : choose(targets, 5);
  for (const bot of bots.slice(1)) await pool(secondaryTargets, (path) => auditHtml(path, bot));
  report.checks = {
    sitemapAnalyses: sitemap.length, feedAnalyses: feedSet.size,
    directoryLinked: sitemap.filter((p) => directory.has(p)).length,
    brandLinked: sitemap.filter((p) => brandLinks.has(p)).length,
    brandPagesChecked: brandPaths.length, htmlAndTextTested: targets.length,
    secondaryBotSamplesEach: secondaryTargets.length,
  };
}
try { await main(); } catch (e) { issue("AUDIT_FAILED", base, e.message); }
writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ ...report, issues: report.issues.length }, null, 2));
for (const row of report.issues.slice(0, 40)) console.error(row.code, row.path, row.detail);
if (report.issues.length) process.exitCode = 1;
