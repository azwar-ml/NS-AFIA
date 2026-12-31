# Known issues

Limits that are still true on 2026-12-31. Work to remove them is in the [build plan](../BUILD_PLAN.md). Security work is listed there as tasks only; this public file gives no detail.

## Data

- **Stored prices are synthetic.** The `Price` table has no source column. Never show these rows as market data. The public stock table does not use them.
- **Price history is missing.** The stock table reads one day's figures from PSX, so there is no chart yet.
- **Fundamental figures are unverified.** A Shariah result built from them is not evidence. Missing figures give "insufficient evidence", never a pass.
- **KMI-30 list.** Sector names in `database/seeds/kmi30.ts` were filled in by hand, weights are equal placeholders, and rank is alphabetical.
- **Macro figures.** There is no verified source, so the API answers 503. The old macro risk chart was removed from the app.

## Product

- **The API is not online.** Sign-in, dashboards, watchlist and notes work only on a developer's computer.
- **Accounts are switched off** (`AUTH_V2_ENABLED`) until the phase 2 security tasks are done and the owner approves the accounts migration.
- **Two migrations wait for the owner:** `20261230000000_six_test_screening_and_memo_evidence` and `20261231000000_watchlist_and_notes`.
- **Memos.** The memo shows "unavailable" when evidence, settings or a valid AI answer is missing. A real call to the AI provider has not been tested.
- **Price table after a new version.** PSX closed the connection during builds on the hosting service on 2026-12-31. The table then shows names without prices for up to about 20 minutes, until the running site reads PSX. The reason for a failed reading is in the server log and in the `data-reason` attribute on the page.
- **Valuation tool.** It works on an example cash flow, not on company accounts, and says so on the page.
- **Google sign-in and email delivery** need keys and a controlled test on a real address.
- **Legal pages are drafts.**
- **Payments do not exist.** Paid plans are provisional.

## Development

- **Ports.** Other programs on the owner's computer use ports 3000 and 8000. Use `pnpm dev` (web 3100, API 8100), and a separate Next.js output folder when a dev server and a build run at the same time.
- **Tests use mocks.** API tests do not prove the database or outside providers work. Signed-in pages have no browser tests against a real account.
- **CI** does not run the browser tests, and the saved screenshots were made on Windows only.
- **Dependencies.** NestJS 10 should move to 11 in its own reviewed change. Node 24 prints deprecation warnings from the Nest CLI and `concurrently`.
- **Redis** is optional and was never exercised.
