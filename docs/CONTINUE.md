# Continue from here

Written on 2026-12-31. The [build plan](BUILD_PLAN.md) stays the only plan: this page says where the work stopped.

## What is live

- Site: <https://ns-afia.vercel.app>, from branch `main`. Public pages, the research section (37 articles), the daily PSX table, the pricing page and the sign-in pages.
- The day job of 2026-12-31 (`update/day-1`) is merged into `main`, except its last commit `cde6042`. That commit and the follow-up work are on branch `update/day-2`, which is not merged and not deployed.
- `/preview/...` pages answer 404 on the live site. They open on a local computer only.

## Done

- Public site: sign-in pages, research section, top 15 KSE-100 table read once per trading day, pricing from `packages/plan-rules`.
- **Sign-in works end to end on a test database** (`update/day-1`): register, email code, onboarding, dashboard, reload after the access token has run out, sign out, reset password, sign in again. Sessions use a 15 minute access token and a 30 day refresh token that changes at each use; no session lives past 90 days. The password is set in the same step as the email code, so only a person who can read the mailbox chooses it.
- Account page: name, password, active sessions with "Sign out", sign out everywhere, delete account with a confirm step.
- Watchlist and notes pages, admin pages and a read-only record of plan and role changes, tried as five test people. The watchlist and private notes are labelled Available in `packages/plan-rules`; the public pages still say that accounts are opening soon.
- A page `/data-sources` that says where each figure comes from.
- Follow-up on `update/day-2`: the PSX column is named "Free-float market value (PKR million)" with one line that explains it; a page `/glossary` with 14 market terms, which the question box uses as prepared answers; email codes have 8 digits with a limit of 20 wrong codes in 24 hours for one person; a password reset and the end of the old sessions are one database step; a registration that is not confirmed ends after 24 hours, and the name and the terms time come from the person who enters the code; an API route without an access label is refused.
- Company pages `/markets/<symbol>` from the saved PSX reading. Homepage question box with prepared answers, no AI.
- Go-live preparation: health addresses, security headers, smoke script, [deployment/GO_LIVE.md](deployment/GO_LIVE.md).

## Not done

- The API is not online, so nobody can sign in on the live site. The sign-in pages say "Accounts are opening soon".
- No migration was applied to the owner's database `kmi_30_dev`. Three wait for approval (see [database/CLAUDE.md](../database/CLAUDE.md)).
- Payments, the AI assistant, portfolios, alerts, company accounts and ratios, and price history are not built. The pages mark them "Planned".
- There is no safe command yet that makes the first super admin on a live database. GO_LIVE.md describes the manual step.
- The About page says little: it needs facts from the owner.
- Privacy, terms and risk disclosure are drafts that wait for a lawyer.
- `README.md` has links to documents that were removed. It is the owner's file and was not edited.
- Search engines are told not to index the site until the public address is set (see "The owner must decide").

## Not tested

- Anything on a hosting service: the API, the database and the release step have only run on this computer.
- Real email through the sending service, and Google sign-in with real keys (tests use files and a fake Google).
- The container files in `infrastructure/docker`: Docker is not installed on this computer.
- The web content security policy is in report-only mode and was not checked page by page.
- The article figures in dark theme use light panels: looked at, not redrawn.

## Known behaviour of the price table

During a build on the hosting service, PSX closed the connection on 2026-12-31 (`UND_ERR_SOCKET`), twice. The running site then read PSX without trouble about 20 minutes later. So after a new version goes live, the table can show names without prices for up to about 20 minutes, then it fills in by itself. The reason for a failed reading is in the server log (`kse100_read`) and in the `data-reason` attribute of the message on the page.

## Next steps, in order

1. Owner tries the test version (see below), reviews `update/day-2` and merges what is approved. The glossary wording waits for the owner's reading.
2. Back up the local database, then apply the three waiting migrations (owner approval).
3. Choose hosting for the API and the database, and a domain. Follow [deployment/GO_LIVE.md](deployment/GO_LIVE.md) and run `scripts/smoke.mjs`.
4. Write the one-time command for the first super admin.
5. Company pages, second part: accounts and ratios with their source, then the Shariah screening page with each test's input, limit and source.
6. Lawyer review of the legal pages and of anything that looks like a rating or valuation of a real company.
7. Payments and the AI assistant, after the points above.

## The test version

It runs on one computer, against the local database `ns_afia_test`. It never opens `kmi_30_dev`, sends no email and calls no outside service. Prices are invented example companies unless `-RealPrices` is given.

| Task | Command |
| --- | --- |
| First start: create the database, apply migrations, make five test people, start | `.\scripts\start-test.ps1 -Prepare` |
| Later starts | `.\scripts\start-test.ps1` |
| Website and API | <http://localhost:3110> and <http://localhost:8110> |
| Sign-in details of the test people | `update\day\TEST_SIGN_IN.txt` on this computer (never committed) |
| Emails with the codes | files in `update\day\outbox` |
| Check the test database against the schema | `node --env-file=.env scripts/test-db.cjs diff` |
| Smoke check of a running site | `node scripts/smoke.mjs http://localhost:3110 --outbox update/day/outbox` |

The browser tests `live-journey`, `live-access` and `live-dashboards` in `apps/web/tests/e2e` run against this test version. Each file says at its top which settings it needs. They are skipped in the normal run.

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

Last results, 2026-12-31, follow-up on `update/day-2`: 12 of 12 code checks, 221 API tests and both builds pass. Browser tests: the run was stopped at the owner's request after 105 tests, all passing. Not run after this work: the rest of the browser tests, the three real-login tests, the smoke script and a look at the changed pages. The saved homepage screenshots at phone width are older than the change that lets long company names wrap, so those screenshot tests are expected to differ until they are looked at and refreshed. Earlier results of the day job: 255 browser tests and 15 real-login tests passed. Lighthouse mobile then: homepage 92, one article 93, one company page 97 for performance; accessibility 100 on all three.

## The owner must decide

1. Hosting for the API and the database, and the domain name.
2. The public address, so search engines may index the site (`NEXT_PUBLIC_SITE_URL`).
3. When to apply the three migrations, and when to switch on `AUTH_V2_ENABLED`.
4. The plan limits in `packages/plan-rules`, and the prices of the paid plans.
5. What the About page says: who is behind NS-AFIA, where, and at what stage.
6. A lawyer for the legal pages and the licence question; one finance reviewer and one Shariah reviewer.
7. The email sending account, the Google sign-in keys, the AI provider and its daily spending cap.
8. Whether to update the links in `README.md`.
9. Whether the 60 question and answer drafts (kept outside the repository, in `update/day/QA_DRAFTS.md`) may be published.
10. Whether "Free float (million shares)" is the right label for the PSX column `FREEFLOAT (M)` on the company pages.
