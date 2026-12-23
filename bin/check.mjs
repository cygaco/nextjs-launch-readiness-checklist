#!/usr/bin/env node
/**
 * Next.js App Router Launch Readiness Checker (MIT)
 * Zero-dependency Node 20+ CLI to audit HTTP security headers, raw SSR HTML words,
 * self-canonical tag, Open Graph image (<300 KB), Privacy/Terms links, and robots.txt rules.
 *
 * Usage:
 *   node bin/check.mjs https://your-nextjs-site.com [--strict] [--json]
 *   node bin/check.mjs --fixture fixtures/pass.html [--headers fixtures/pass-headers.json] [--robots fixtures/robots.txt]
 *   node bin/check.mjs --self-test
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

const REQUIRED_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "content-security-policy",
  "x-frame-options",
  "permissions-policy",
];
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot"];

function printHelp() {
  console.log(`Next.js Launch Readiness Checker (zero-dependency Node 20+ CLI)

Usage:
  node bin/check.mjs <url> [options]
  node bin/check.mjs --fixture <html-file> [--headers <json-file>] [--robots <robots-file>] [options]
  node bin/check.mjs --self-test

Options:
  --fixture <path>   Audit a local HTML file completely offline (no network requests)
  --headers <path>   Optional JSON file of response headers for --fixture mode
  --robots <path>    Optional local robots.txt file for --fixture mode
  --strict           Exit with code 1 when any check returns FAIL (for CI gates)
  --json             Output structured JSON instead of formatted terminal text
  --self-test        Run offline checks against bundled pass/fail fixtures
  -h, --help         Show this help text

Examples:
  node bin/check.mjs https://your-nextjs-site.com
  node bin/check.mjs --fixture fixtures/pass.html --headers fixtures/pass-headers.json --robots fixtures/robots.txt
  node bin/check.mjs --self-test
`);
}

function stripToVisibleText(html) {
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;
  return body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeHeaderMap(rawHeaders) {
  const map = new Map();
  if (!rawHeaders) return map;
  if (typeof rawHeaders.get === "function" && typeof rawHeaders.forEach === "function") {
    rawHeaders.forEach((val, key) => map.set(key.toLowerCase(), String(val)));
    return map;
  }
  for (const [key, val] of Object.entries(rawHeaders)) {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      map.set(key.toLowerCase(), String(val));
    }
  }
  return map;
}

function evaluateDocument({ label, status = 200, html, headerMap, robotsTxt = null, robotsStatus = 200, ogResult = null }) {
  const checks = [];

  // 1. HTTP Security Headers
  const presentHeaders = REQUIRED_HEADERS.filter((h) => headerMap.has(h));
  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headerMap.has(h));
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
    detail: canonicalMatch ? canonicalMatch[1] : 'Missing <link rel="canonical">',
  });

  // 4. Open Graph Image (< 300 KB)
  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (!ogMatch) {
    checks.push({ area: "Marketing", name: "Open Graph image", status: "FAIL", detail: "Missing og:image meta tag" });
  } else if (ogResult) {
    checks.push(ogResult);
  } else {
    checks.push({
      area: "Marketing",
      name: "Open Graph image tag",
      status: "PASS",
      detail: `Offline check found og:image (${ogMatch[1]})`,
    });
  }

  // 5. Privacy Policy & Terms links
  const hasPrivacy = /href=["'][^"']*privacy[^"']*["']/i.test(html);
  const hasTerms = /href=["'][^"']*terms[^"']*["']/i.test(html);
  checks.push({
    area: "Privacy",
    name: "Footer Privacy and Terms links",
    status: hasPrivacy && hasTerms ? "PASS" : hasPrivacy || hasTerms ? "WARN" : "FAIL",
    detail: `Privacy: ${hasPrivacy ? "found" : "missing"} | Terms: ${hasTerms ? "found" : "missing"}`,
  });

  // 6. robots.txt AI crawler visibility
  if (robotsTxt === null) {
    checks.push({
      area: "Search",
      name: "robots.txt AI search crawlers",
      status: "WARN",
      detail: robotsStatus ? `robots.txt returned HTTP ${robotsStatus}` : "No robots.txt provided for offline check",
    });
  } else {
    const blocked = AI_BOTS.filter((bot) =>
      new RegExp(`User-agent:\\s*${bot}[\\s\\S]{0,120}Disallow:\\s*/\\s*$`, "im").test(robotsTxt),
    );
    checks.push({
      area: "Search",
      name: "robots.txt AI search crawlers",
      status: blocked.length === 0 ? "PASS" : "WARN",
      detail: blocked.length === 0
        ? "No major AI search bots blocked"
        : `Blocked: ${blocked.join(", ")}`,
    });
  }

  const summary = {
    pass: checks.filter((c) => c.status === "PASS").length,
    warn: checks.filter((c) => c.status === "WARN").length,
    fail: checks.filter((c) => c.status === "FAIL").length,
  };

  return { target: label, status, checks, summary };
}

async function auditLiveUrl(targetRaw) {
  const targetUrl = new URL(targetRaw);
  const res = await fetch(targetUrl.href, {
    redirect: "follow",
    headers: { "user-agent": "Mozilla/5.0 (compatible; NextjsLaunchCheck/1.0; +https://www.vladz.ai/tools/security-headers-checker)" },
  });
  const html = await res.text();
  const headerMap = normalizeHeaderMap(res.headers);

  let ogResult = null;
  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogMatch) {
    try {
      const ogUrl = new URL(ogMatch[1], res.url).href;
      const ogRes = await fetch(ogUrl, { redirect: "follow" });
      const buf = Buffer.from(await ogRes.arrayBuffer());
      const kb = Math.round(buf.length / 1024);
      ogResult = {
        area: "Marketing",
        name: "Open Graph image (<300 KB)",
        status: ogRes.ok && kb <= 300 ? "PASS" : ogRes.ok ? "WARN" : "FAIL",
        detail: `HTTP ${ogRes.status}, ${kb} KB (${ogUrl})`,
      };
    } catch (err) {
      ogResult = { area: "Marketing", name: "Open Graph image", status: "FAIL", detail: `Fetch error: ${err.message}` };
    }
  }

  let robotsTxt = null;
  let robotsStatus = 0;
  try {
    const robotsRes = await fetch(new URL("/robots.txt", targetUrl.origin).href);
    robotsStatus = robotsRes.status;
    if (robotsRes.ok) robotsTxt = await robotsRes.text();
  } catch {
    robotsTxt = null;
  }

  return evaluateDocument({
    label: res.url,
    status: res.status,
    html,
    headerMap,
    robotsTxt,
    robotsStatus,
    ogResult,
  });
}

function auditLocalFixture({ fixturePath, headersPath, robotsPath }) {
  const resolvedHtml = path.resolve(process.cwd(), fixturePath);
  if (!fs.existsSync(resolvedHtml)) {
    throw new Error(`Fixture HTML file not found: ${resolvedHtml}`);
  }
  const html = fs.readFileSync(resolvedHtml, "utf8");
  let headerMap = new Map();
  if (headersPath) {
    const resolvedHeaders = path.resolve(process.cwd(), headersPath);
    headerMap = normalizeHeaderMap(JSON.parse(fs.readFileSync(resolvedHeaders, "utf8")));
  }
  let robotsTxt = null;
  if (robotsPath) {
    const resolvedRobots = path.resolve(process.cwd(), robotsPath);
    robotsTxt = fs.readFileSync(resolvedRobots, "utf8");
  }
  return evaluateDocument({
    label: `offline:${fixturePath}`,
    status: 200,
    html,
    headerMap,
    robotsTxt,
    robotsStatus: robotsTxt !== null ? 200 : 0,
  });
}

function printReport(report, asJson) {
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  console.log(`\nNext.js Launch Readiness Check -> ${report.target} (HTTP ${report.status})\n`);
  for (const c of report.checks) {
    console.log(`[${c.status.padEnd(4)}] [${c.area.padEnd(9)}] ${c.name}: ${c.detail}`);
  }
  console.log(`\nSummary: ${report.summary.pass} PASS | ${report.summary.warn} WARN | ${report.summary.fail} FAIL`);
  console.log("\nWant the full 5-area check across Privacy, Security, Usability, Search, and Marketing?");
  console.log("Run a free 30-second hosted check at https://www.vladz.ai/check\n");
}

function runSelfTest() {
  const passReport = auditLocalFixture({
    fixturePath: path.join(REPO_ROOT, "fixtures", "pass.html"),
    headersPath: path.join(REPO_ROOT, "fixtures", "pass-headers.json"),
    robotsPath: path.join(REPO_ROOT, "fixtures", "robots.txt"),
  });
  assert.equal(passReport.summary.fail, 0, "Expected 0 failures on pass fixture");
  assert.equal(passReport.summary.pass, 6, "Expected all 6 checks to pass on pass fixture");

  const failReport = auditLocalFixture({
    fixturePath: path.join(REPO_ROOT, "fixtures", "fail.html"),
  });
  assert.ok(failReport.summary.fail >= 4, "Expected >= 4 failures on fail fixture");

  console.log("Self-test passed (offline, zero network calls):");
  console.log(`  pass.html -> ${passReport.summary.pass} PASS, ${passReport.summary.warn} WARN, ${passReport.summary.fail} FAIL`);
  console.log(`  fail.html -> ${failReport.summary.pass} PASS, ${failReport.summary.warn} WARN, ${failReport.summary.fail} FAIL`);
}

function parseArgs(argv) {
  const opts = { url: null, fixture: null, headers: null, robots: null, strict: false, json: false, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") opts.help = true;
    else if (arg === "--self-test") opts.selfTest = true;
    else if (arg === "--strict") opts.strict = true;
    else if (arg === "--json") opts.json = true;
    else if (arg === "--fixture" && argv[i + 1]) opts.fixture = argv[++i];
    else if (arg === "--headers" && argv[i + 1]) opts.headers = argv[++i];
    else if (arg === "--robots" && argv[i + 1]) opts.robots = argv[++i];
    else if (/^https?:\/\//i.test(arg)) opts.url = arg;
    else throw new Error(`Unknown or incomplete argument: ${arg}`);
  }
  return opts;
}

async function run() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (opts.selfTest) {
    runSelfTest();
    return;
  }
  if (!opts.url && !opts.fixture) {
    printHelp();
    process.exit(1);
  }

  const report = opts.fixture
    ? auditLocalFixture({ fixturePath: opts.fixture, headersPath: opts.headers, robotsPath: opts.robots })
    : await auditLiveUrl(opts.url);

  printReport(report, opts.json);
  if (opts.strict && report.summary.fail > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(`Check failed: ${err.message}`);
  process.exit(1);
});
