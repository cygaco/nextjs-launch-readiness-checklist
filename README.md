# Next.js Launch Readiness Checklist & Zero-Dependency CLI

A practical, zero-dependency pre-launch checker and checklist for **Next.js App Router** apps before you go live. Covers the exact gaps measured across 105 real indie app launches across **Privacy, Security, Search, Marketing, and Customer readiness**.

Run the full free 30-second hosted scan (including standard phone layout, SSL, broken links, and structured data) at **[https://www.vladz.ai/check/nextjs-ad-ready](https://www.vladz.ai/check/nextjs-ad-ready)** or test headers directly at **[https://www.vladz.ai/tools/security-headers-checker](https://www.vladz.ai/tools/security-headers-checker)**.

## Quick Start (Node 20+, Zero Dependencies)

```bash
git clone https://github.com/cygaco/nextjs-launch-readiness-checklist.git
cd nextjs-launch-readiness-checklist
node bin/check.mjs https://your-nextjs-site.com
```

### What the CLI Checks Instantly

| Area | Check | Pass Condition |
| :--- | :--- | :--- |
| **Security** | 6 core HTTP response headers | `HSTS`, `X-Content-Type-Options`, `Referrer-Policy`, `CSP`, `X-Frame-Options`, `Permissions-Policy` all present |
| **Search** | Raw server-rendered HTML words | At least 120 visible words returned before client JavaScript runs |
| **Search** | Self-canonical `<link rel="canonical">` | Present in initial server HTML |
| **Search** | `robots.txt` AI crawler access | `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot` not accidentally blocked |
| **Marketing** | Live `og:image` check | Returns HTTP 200 and stays under 300 KB |
| **Privacy** | Footer Privacy & Terms links | Both policy routes linked on the homepage |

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

1. **Privacy:** Working `/privacy` and `/terms` routes, real contact email, clear analytics consent before non-essential tags fire, zero leaked personal emails in public source.
2. **Security:** All 6 HTTP headers above, zero server secrets (`DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) in `.next/static/**/*.js`, and RLS verified on every database table.
3. **Search:** Clean `robots.ts` and `sitemap.ts`, self-canonical URLs across every route, JSON-LD entity schema, and zero accidental `noindex` flags carried over from staging.
4. **Marketing:** Verified `1200x630` landscape Open Graph card (`< 300 KB`) plus `1:1` square icon, crisp page title and description, and single-fire analytics without SPA double-counting.
5. **Customers:** Signup, login email code, and checkout tested on a standard phone with zero horizontal overflow, plus Stripe switched cleanly from Test Mode to Live Mode.

## Companion Resources & Empirical Data

- **Hosted 30-Second Next.js Check:** [https://www.vladz.ai/check/nextjs-ad-ready](https://www.vladz.ai/check/nextjs-ad-ready)
- **Free Security Headers Checker:** [https://www.vladz.ai/tools/security-headers-checker](https://www.vladz.ai/tools/security-headers-checker)
- **Empirical Study #3 (105 Indie App Launch Scans):** [https://www.vladz.ai/studies/nextjs-ssr-vs-lovable-bolt-vite-spa-launch-benchmarks](https://www.vladz.ai/studies/nextjs-ssr-vs-lovable-bolt-vite-spa-launch-benchmarks)
- **Stripe Test-to-Live Launch Checks:** [https://www.vladz.ai/guides/stripe-payment-launch-checks](https://www.vladz.ai/guides/stripe-payment-launch-checks)
- **Independent AI Coding Benchmarks:** [https://founderbench.ai](https://founderbench.ai)

Maintained by [Vladislav Zhirnov](https://www.vladz.ai/about) (MIT License).
