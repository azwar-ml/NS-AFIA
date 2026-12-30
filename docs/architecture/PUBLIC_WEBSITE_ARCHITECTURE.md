# Public website architecture

The public site lives in `apps/web/src/app/(marketing)` and uses the Next.js App Router. Public pages share one header, one footer, the theme switch and the design tokens in `apps/web/src/styles/public-site.css`. They are built ahead of time and must work when the API is not reachable.

Lines marked **(2026-12-31)** were built on branch `update/night-1` and wait for the owner's review. Status is in the [build plan](../BUILD_PLAN.md).

## Addresses

| Group | Addresses |
| --- | --- |
| Marketing | `/`, `/product`, `/features`, `/technology`, `/solutions` and its four audience pages, `/markets`, `/pricing`, `/demo`, `/about`, `/resources`, `/contact`, `/faq`, `/privacy`, `/terms`, `/risk-disclosure` |
| Research **(2026-12-31)** | `/research`, `/research/methodology`, six category pages `/research/[category]`, 37 article pages `/research/[category]/[slug]` |
| Sign-in | `/login`, `/register`, `/verify-email`, `/passwordless`, `/forgot-password`, `/reset-password` |
| Signed-in app | `/dashboard`, `/market-overview`, `/news`, `/shariah`, `/ai-committee`, `/support`, `/onboarding`, `/account`, `/settings`. `/terminal` leads to `/dashboard` **(2026-12-31)** |
| Admin | `/admin`, `/admin/inquiries`, and **(2026-12-31)** `/admin/users` and `/admin/system` |
| Previews **(2026-12-31)** | `/preview/free`, `/preview/investor`, `/preview/admin`: the dashboards with sample people under a "Preview with sample data" bar. Not served on the production site |

Most marketing pages are one route, `(marketing)/[...page]/page.tsx`, fed by `components/public-site/content.ts`. The homepage, `/product` and the research pages have their own files.

## Where public pages get their data

| Part | Source |
| --- | --- |
| Top 15 stock table **(2026-12-31)** | Server code in `apps/web/src/lib/market/` reads the PSX KSE-100 page once per trading day, checks it, and saves the result. Every visitor sees the same saved result with its date and a link to PSX. When no checked result exists, the table shows the company names and "Prices are not available right now". The browser never calls PSX |
| Research **(2026-12-31)** | Files in `apps/web/content/research`, read when the site is built. The byline is "NS-AFIA Research" |
| Pricing | The shared list in `packages/plan-rules`. Paid plans are provisional: there are no payments |
| Product preview | Drawings with made-up company names, labelled as illustrations |
| Contact form | `POST /public/inquiries` on the API. It reports success only after the database accepts the message |

No public page shows an invented price, score, user or review as real, and no page says "Live".

## Search engines and sharing

Set `NEXT_PUBLIC_SITE_URL` on the real site for canonical addresses, the sitemap and sharing data. While it is not set, `robots.ts` tells search engines to stay away. Signed-in and admin pages are marked "noindex" and are left out of the sitemap. Legal pages are drafts until a lawyer reviews them.
