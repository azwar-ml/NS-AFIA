# Continue from here

Written on 2026-12-31. The [build plan](BUILD_PLAN.md) stays the only plan: this page says where the work stopped.

## What is live

- Site: <https://ns-afia.vercel.app>. Branch `main` holds the same files as branch `update/night-1`.
- Public pages, the research section (37 articles), the daily PSX table, the pricing page and the sign-in pages.
- `/preview/...` pages answer 404 on the live site. They open on a local computer only.

## Done

- Sign-in pages redesigned. Research section with six categories and a methodology page.
- Top 15 KSE-100 table: the server reads PSX once per trading day, checks the page, saves the result and shows its date and a link to PSX. A dropped connection gets one second try. When no checked reading exists, the table shows names only and says so.
- One app shell with Free, paid and admin homes. Plans, features and limits come from `packages/plan-rules`, and the API enforces them.
- Watchlist, notes and admin endpoints in the API, with tests.
- Two rounds of page fixes on public pages, sign-in pages and previews.
- Structure cleaned: old documents, empty packages, the Python scaffold, empty folders, placeholder files and Turbo are gone. Old documents stay in the git history.

## Not done

- The API is not online, so nobody can sign in on the live site. The sign-in pages say "Accounts are opening soon".
- The watchlist and notes migration is written but not applied. Those endpoints answer 503 until it is.
- Payments, the AI assistant, company pages, portfolios and alerts are not built. The pages mark them "Planned".
- The About page says little: it needs facts from the owner.
- Privacy, terms and risk disclosure are drafts that wait for a lawyer.
- `README.md` has links to documents that were removed. It is the owner's file and was not edited.
- Search engines are told not to index the site until the public address is set (see "The owner must decide").

## Not tested

- Signed-in pages with a real session against a real database. Tests use mocks, and previews use sample people.
- The two waiting migrations on any database.
- The container files in `infrastructure/docker`: edited, not built.
- Real email codes and Google sign-in.
- The article figures in dark theme use light panels: looked at, not redrawn.

## Known behaviour of the price table

During a build on the hosting service, PSX closed the connection on 2026-12-31 (`UND_ERR_SOCKET`), twice. The running site then read PSX without trouble about 20 minutes later. So after a new version goes live, the table can show names without prices for up to about 20 minutes, then it fills in by itself. The reason for a failed reading is in the server log (`kse100_read`) and in the `data-reason` attribute of the message on the page.

## Next steps, in order

1. Owner reviews the live site and this branch.
2. Back up the local database, then apply the two waiting migrations (owner approval).
3. Choose hosting for the API and the database, and a domain. Set `NEXT_PUBLIC_SITE_URL` on the website host.
4. Put the API online, then finish sign-in: sessions that renew, account page, tests for every admin route.
5. Company page with sourced figures, then the Shariah screening page with each test's input, limit and source.
6. Lawyer review of the legal pages and of anything that looks like a rating or valuation of a real company.
7. Payments and the AI assistant, after the points above.

## Start and test

Run from the repository root. `pnpm` is used through `corepack`.

| Task | Command |
| --- | --- |
| Install | `corepack pnpm install` |
| Start web (3100) and API (8100) | `corepack pnpm dev` |
| Type checks, lint, schema check, API tests | `node .claude/skills/validate/scripts/check-code.cjs` |
| Browser tests, with a production build | `corepack pnpm --dir apps/web exec playwright test` |
| Refresh the saved screenshots after an intended design change | add `--update-snapshots` to the line above |
| Production build of the website only | `corepack pnpm run build:frontend` |
| Production build of the API only | `corepack pnpm run build:backend` |

Use `localhost`, not `127.0.0.1`. Browser tests use invented companies from `apps/web/tests/e2e/fixtures`, never PSX.

Last results, 2026-12-31: 10 of 10 code checks, 166 API tests, 219 browser tests, both builds. Lighthouse mobile: homepage 91, article 94, research list 90 for performance; accessibility 100 on all three.

## The owner must decide

1. Hosting for the API and the database, and the domain name.
2. The public address, so search engines may index the site (`NEXT_PUBLIC_SITE_URL`).
3. When to apply the two migrations, and when to switch on `AUTH_V2_ENABLED`.
4. The plan limits in `packages/plan-rules`, and the prices of the paid plans.
5. What the About page says: who is behind NS-AFIA, where, and at what stage.
6. A lawyer for the legal pages and the licence question; one finance reviewer and one Shariah reviewer.
7. The email sending account, the Google sign-in keys, the AI provider and its daily spending cap.
8. Whether to update the links in `README.md`.
