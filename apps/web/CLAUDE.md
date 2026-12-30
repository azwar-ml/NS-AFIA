# Web app (Next.js App Router)

One app, several route groups: `(marketing)` public site, `(auth)` sign-in, `(workspace)` and `(terminal)` signed-in app, `(admin)` administration.

## Visual identity: locked

The owner approved the look. Do not change:

- the logo in `components/public-site/brand.tsx` and `app/icon.svg`
- the `--site-*` colours, dark and light, in `styles/public-site.css`
- the dark green and mint grading of the hero; new footage must be graded to match it

Improve layout, spacing, type, copy, states and motion within that identity. New colours come from existing tokens.

## Public site

- The site is already built. Improve the existing pages and components; do not rebuild from scratch, and keep every current URL and working flow (sign-in, sign-up, codes, contact) intact.
- Components live in `components/public-site/`. Most inner pages are one route, `(marketing)/[...page]/page.tsx`, fed by `content.ts`. `/product` has its own page.
- NS-AFIA covers the whole PSX. Shariah screening is one service among others: keep it out of the hero, page titles and search descriptions, and use no religious wording for the brand.
- The stock table shows real PSX numbers, read by server code once per trading day (`lib/market/`). Everyone sees the same saved result, with its date and a link to PSX. Never write "Live". Never mix real and invented numbers: when no checked result exists, show the names with "Prices are not available right now". Tests use made-up companies; no real price goes into a file.
- Research lives under `/research`, built from files in `content/research`. The byline is "NS-AFIA Research": never invent an author, a team or a photo, and never change a number, date or source in an article.
- Plan names, features and limits come from `@ns-afia/plan-rules` only.
- Public pages must work with the API switched off.
- Use real screenshots or clearly labelled illustrations. No fake prices, users, testimonials, logos or statistics.
- "Get early access" is fine; "Buy" is not, until payments exist.

## Signed-in app

- The browser calls `/api` on the site's own address and `next.config.js` forwards it to `API_ORIGIN`. Keep it that way: the sign-in cookie depends on it.
- Requests go `lib/api.ts` → `hooks/useApi.ts` → page, with types in `types/api.ts`. No database access here.
- `middleware.ts` only checks that a cookie exists. The API makes the real decision.
- One app shell in the site colours, built on 2026-12-31 and waiting for the owner's review. Free, paid and admin homes use the same components; `/preview/free`, `/preview/investor` and `/preview/admin` show them with sample people under a "Preview with sample data" bar.
- The page only hides what the API already refuses. Parts that are not built say "Planned"; never fake them.
- The valuation tool at `/valuation` uses an example cash flow, not company accounts. Do not show the synthetic prices from the local database.

## Quality bar for any page

- Works at 360, 390, 768, 1024 and 1440 px with no sideways scroll, in both themes
- Keyboard usable, visible focus, WCAG 2.2 AA contrast, respects reduced motion
- Loading, empty, error and success states
- Look at it in a browser before calling it done. A passing build is not proof.
