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
- The homepage stock table shows real company names with made-up figures under a visible "Sample data" label, by the owner's instruction, until licensed data arrives. Never write "Live".
- Public pages must work with the API switched off.
- Use real screenshots or clearly labelled illustrations. No fake prices, users, testimonials, logos or statistics.
- "Get early access" is fine; "Buy" is not, until payments exist.

## Signed-in app

- The browser calls `/api` on the site's own address and `next.config.js` forwards it to `API_ORIGIN`. Keep it that way: the sign-in cookie depends on it.
- Requests go `lib/api.ts` → `hooks/useApi.ts` → page, with types in `types/api.ts`. No database access here.
- `middleware.ts` only checks that a cookie exists. The API makes the real decision.
- It still carries the old "KMI-30 Alpha" brand and look. That changes in its own step, not as a side effect.
- Mocked today: DCF cash flow, macro risk matrix. `components/ui/faq-accordion.tsx` now says prices are updated once every trading day; that becomes true when update phase 4 connects real prices.

## Quality bar for any page

- Works at 360, 390, 768, 1024 and 1440 px with no sideways scroll, in both themes
- Keyboard usable, visible focus, WCAG 2.2 AA contrast, respects reduced motion
- Loading, empty, error and success states
- Look at it in a browser before calling it done. A passing build is not proof.
