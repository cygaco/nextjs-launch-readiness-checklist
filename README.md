# Next.js Launch Readiness Checklist & Zero-Dependency CLI

A practical, zero-dependency pre-launch checker and checklist for **Next.js App Router** apps before real people depend on them. Covers the gaps measured across 105 live indie app launches across **Privacy, Security, Usability, Search, and Marketing**.

Run the full free 30-second hosted scan (including standard phone layout, SSL, broken links, and structured data) at [https://www.vladz.ai/check](https://www.vladz.ai/check) or test headers directly at [https://www.vladz.ai/tools/security-headers-checker](https://www.vladz.ai/tools/security-headers-checker).

## 30-Second Quickstart (Node 20+, Zero Dependencies)

```bash
git clone https://github.com/cygaco/nextjs-launch-readiness-checklist.git
cd nextjs-launch-readiness-checklist
node bin/check.mjs https://your-nextjs-site.com
```

Want to verify the CLI completely offline with zero network calls first?

```bash
node bin/check.mjs --self-test
node bin/check.mjs --fixture fixtures/pass.html --headers fixtures/pass-headers.json --robots fixtures/robots.txt
```

Useful CLI flags: `--strict` (exit 1 on any `FAIL`), `--json` (machine-readable output), `--fixture <html-file>`, `--headers <json-file>`, `--robots <robots-file>`, and `--help`.

## Real Sample Terminal Output

Passing offline fixture run (`node bin/check.mjs --fixture fixtures/pass.html --headers fixtures/pass-headers.json --robots fixtures/robots.txt`):

```text
Next.js Launch Readiness Check -> offline:fixtures/pass.html (HTTP 200)

[PASS] [Security ] Core HTTP security headers: All 6 headers present
[PASS] [Search   ] Server-rendered raw HTML words: 144 visible words before JavaScript runs
[PASS] [Search   ] Canonical link tag: https://example.com/
[PASS] [Marketing] Open Graph image tag: Offline check found og:image (https://example.com/og-card.png)
[PASS] [Privacy  ] Footer Privacy and Terms links: Privacy: found | Terms: found
[PASS] [Search   ] robots.txt AI search crawlers: No major AI search bots blocked

Summary: 6 PASS | 0 WARN | 0 FAIL
```

Failing blank-shell fixture run (`node bin/check.mjs --fixture fixtures/fail.html`):

```text
Next.js Launch Readiness Check -> offline:fixtures/fail.html (HTTP 200)

[FAIL] [Security ] Core HTTP security headers: 0/6 present; missing: strict-transport-security, x-content-type-options, referrer-policy, content-security-policy, x-frame-options, permissions-policy
[FAIL] [Search   ] Server-rendered raw HTML words: 0 visible words before JavaScript runs
[FAIL] [Search   ] Canonical link tag: Missing <link rel="canonical">
[FAIL] [Marketing] Open Graph image: Missing og:image meta tag
[FAIL] [Privacy  ] Footer Privacy and Terms links: Privacy: missing | Terms: missing
[WARN] [Search   ] robots.txt AI search crawlers: No robots.txt provided for offline check

Summary: 0 PASS | 1 WARN | 5 FAIL
```

## What the CLI Checks

| Area | Check | Pass Condition |
| :--- | :--- | :--- |
| **Security** | 6 core HTTP response headers | `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `CSP`, `X-Frame-Options`, `Permissions-Policy` all present |
| **Search** | Raw server-rendered HTML words | At least 120 visible body words returned before client JavaScript runs |
| **Search** | Self-canonical `<link rel="canonical">` | Present in initial server HTML |
| **Search** | `robots.txt` AI crawler access | `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot` not accidentally blocked |
| **Marketing** | Live `og:image` check | Returns HTTP 200 and stays under 300 KB |
| **Privacy** | Footer Privacy and Terms links | Both Privacy Policy and Terms links present on the homepage |

## Copy-Paste GitHub Action for Your Own Repo

Copy [`examples/ci-check.yml`](examples/ci-check.yml) into `.github/workflows/nextjs-launch-check.yml` in your own Next.js repository to gate launches on demand:

```yaml
name: Next.js Launch Readiness Check

on:
  workflow_dispatch:
    inputs:
      site_url:
        description: "Production or preview URL to audit"
        required: true
        default: "https://your-nextjs-site.com"

jobs:
  launch-check:
    runs-on: ubuntu-latest
    steps:
      - name: Set up Node 20
        uses: actions/setup-node@v4
        with:
          node-version: "20"

      - name: Fetch zero-dependency checker
        run: git clone --depth 1 https://github.com/cygaco/nextjs-launch-readiness-checklist.git /tmp/nextjs-launch-check

      - name: Run strict pre-launch audit
        run: node /tmp/nextjs-launch-check/bin/check.mjs "${{ inputs.site_url }}" --strict
```

## Copy-Paste 6-Header Block for `next.config.ts`

Most freshly deployed Next.js apps ship without core response headers. Drop this into `next.config.ts`:

```ts
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: "default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https:; frame-ancestors 'none';",
  },
];
```

## Full 5-Area Pre-Launch Checklist

1. **Privacy:** Working `/privacy` and `/terms` pages, real contact email, clear analytics consent before non-essential tags fire, and zero leaked personal emails in public source.
2. **Security:** All 6 HTTP headers above, zero server secrets (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) in `.next/static/**/*.js`, and Row-Level Security verified on every database table.
3. **Usability:** Signup, login email code, and checkout tested on a standard phone screen with zero sideways scroll, plus Stripe switched cleanly from Test Mode to Live Mode.
4. **Search:** Clean `robots.ts` and `sitemap.ts`, self-canonical URLs across every route, JSON-LD schema, and zero accidental `noindex` flags carried over from staging.
5. **Marketing:** Verified `1200x630` landscape Open Graph card (`< 300 KB`) plus `1:1` square icon, crisp page title and description, and single-fire analytics without double-counting.

## Companion Resources & Empirical Data

- **Free 5-Area Launch Check:** [https://www.vladz.ai/check](https://www.vladz.ai/check)
- **Next.js Launch Check Front Door:** [https://www.vladz.ai/check/nextjs-ad-ready](https://www.vladz.ai/check/nextjs-ad-ready)
- **Security Research & Empirical Studies:** [https://www.vladz.ai/research/security](https://www.vladz.ai/research/security)
- **Free Security Headers Checker:** [https://www.vladz.ai/tools/security-headers-checker](https://www.vladz.ai/tools/security-headers-checker)
- **Empirical Study #3 (105 Indie App Launch Scans):** [https://www.vladz.ai/studies/nextjs-ssr-vs-lovable-bolt-vite-spa-launch-benchmarks](https://www.vladz.ai/studies/nextjs-ssr-vs-lovable-bolt-vite-spa-launch-benchmarks)
- **Independent AI Coding Benchmarks:** [https://founderbench.ai](https://founderbench.ai)

## Security & License

To report a security issue privately, see [SECURITY.md](SECURITY.md). Maintained by [Vladislav Zhirnov](https://www.vladz.ai/about) under the [MIT License](LICENSE).
