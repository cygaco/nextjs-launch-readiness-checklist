#!/usr/bin/env node
/**
 * Next.js App Router Launch Readiness Checker (MIT)
 * Zero-dependency Node 20+ CLI to audit live HTTP security headers, raw SSR HTML words,
 * self-canonical tag, Open Graph image (<300 KB), and AI-search robots.txt rules.
 *
 * Usage:
 *   node bin/check.mjs https://your-nextjs-site.com
 */

const targetRaw = process.argv[2];
if (!targetRaw || !/^https?:\/\//i.test(targetRaw)) {
  console.error("Usage: node bin/check.mjs https://your-nextjs-site.com");
  process.exit(1);
}

const targetUrl = new URL(targetRaw);
const REQUIRED_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "content-security-policy",
  "x-frame-options",
  "permissions-policy",
];
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot"];

function stripToVisibleText(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function run() {
  const res = await fetch(targetUrl.href, {
    redirect: "follow",
    headers: { "user-agent": "Mozilla/5.0 (compatible; NextjsLaunchCheck/1.0; +https://www.vladz.ai/tools/security-headers-checker)" },
  });
  const html = await res.text();
  const checks = [];

  // 1. HTTP Security Headers
  const presentHeaders = REQUIRED_HEADERS.filter((h) => Boolean(res.headers.get(h)));
  const missingHeaders = REQUIRED_HEADERS.filter((h) => !res.headers.get(h));
  checks.push({
    area: "Security",
    name: "Core HTTP security headers",
    status: missingHeaders.length === 0 ? "PASS" : presentHeaders.length >= 4 ? "WARN" : "FAIL",
    detail: missingHeaders.length === 0
      ? "All 6 headers present"
      : `${presentHeaders.length}/6 present; missing: ${missingHeaders.join(", ")}`,
  });

  // 2. Raw HTML SSR Words (No JavaScript)
  const words = stripToVisibleText(html).split(/\s+/).filter(Boolean).length;
  checks.push({
    area: "Search",
    name: "Server-rendered raw HTML words",
    status: words >= 120 ? "PASS" : words >= 30 ? "WARN" : "FAIL",
    detail: `${words} visible words before JavaScript runs`,
  });

  // 3. Canonical Tag
  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)
    || html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  checks.push({
    area: "Search",
    name: "Canonical link tag",
    status: canonicalMatch ? "PASS" : "FAIL",
    detail: canonicalMatch ? canonicalMatch[1] : "Missing <link rel=\"canonical\">",
  });

  // 4. Open Graph Image (< 300 KB)
  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (!ogMatch) {
    checks.push({ area: "Marketing", name: "Open Graph image", status: "FAIL", detail: "Missing og:image meta tag" });
  } else {
    try {
      const ogUrl = new URL(ogMatch[1], res.url).href;
      const ogRes = await fetch(ogUrl, { redirect: "follow" });
      const buf = Buffer.from(await ogRes.arrayBuffer());
      const kb = Math.round(buf.length / 1024);
      checks.push({
        area: "Marketing",
        name: "Open Graph image (<300 KB)",
        status: ogRes.ok && kb <= 300 ? "PASS" : ogRes.ok ? "WARN" : "FAIL",
        detail: `HTTP ${ogRes.status}, ${kb} KB (${ogUrl})`,
      });
    } catch (err) {
      checks.push({ area: "Marketing", name: "Open Graph image", status: "FAIL", detail: `Fetch error: ${err.message}` });
    }
  }

  // 5. Privacy Policy & Terms links
  const hasPrivacy = /href=["'][^"']*privacy[^"']*["']/i.test(html);
  const hasTerms = /href=["'][^"']*terms[^"']*["']/i.test(html);
  checks.push({
    area: "Privacy",
    name: "Footer Privacy & Terms links",
    status: hasPrivacy && hasTerms ? "PASS" : hasPrivacy || hasTerms ? "WARN" : "FAIL",
    detail: `Privacy: ${hasPrivacy ? "found" : "missing"} | Terms: ${hasTerms ? "found" : "missing"}`,
  });

  // 6. robots.txt AI crawler visibility
  try {
    const robotsRes = await fetch(new URL("/robots.txt", targetUrl.origin).href);
    const robotsTxt = robotsRes.ok ? await robotsRes.text() : "";
    const blocked = AI_BOTS.filter((bot) =>
      new RegExp(`User-agent:\\s*${bot}[\\s\\S]{0,120}Disallow:\\s*/\\s*$`, "im").test(robotsTxt),
    );
    checks.push({
      area: "Search",
      name: "robots.txt AI search crawlers",
      status: !robotsRes.ok ? "WARN" : blocked.length === 0 ? "PASS" : "WARN",
      detail: !robotsRes.ok
        ? `robots.txt returned HTTP ${robotsRes.status}`
        : blocked.length === 0
          ? "No major AI search bots blocked"
          : `Blocked: ${blocked.join(", ")}`,
    });
  } catch (err) {
    checks.push({ area: "Search", name: "robots.txt AI search crawlers", status: "WARN", detail: err.message });
  }

  console.log(`\nNext.js Launch Readiness Check -> ${res.url} (HTTP ${res.status})\n`);
  for (const c of checks) {
    console.log(`[${c.status.padEnd(4)}] [${c.area.padEnd(9)}] ${c.name}: ${c.detail}`);
  }
  console.log("\nWant the full 5-area check (including standard phone render, SSL, CSP & Customer readiness)?");
  console.log("Run a free 30-second live check at https://www.vladz.ai/check/nextjs-ad-ready\n");
}

run().catch((err) => {
  console.error(`Check failed: ${err.message}`);
  process.exit(1);
});
