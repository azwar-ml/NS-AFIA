# NS-AFIA build plan

The only plan. It says what is done, what is next and what each phase needs from the owner. Other documents hold detail; if one disagrees with this file, this file wins. [docs/README.md](README.md) lists the other documents.

**Last updated:** 2026-12-31 · **Working branch:** `update/night-1` · The owner merges into `main`.

**Goal:** a professional public website first, then the real product behind it, one working step at a time. The logo, the Inter font and the site colours stay as they are.

## Owner decisions

Newest first. A newer line wins over an older one.

| Date | Decision | Effect |
| --- | --- | --- |
| 2026-12-31 | NS-AFIA covers the whole Pakistan Stock Exchange (PSX). Shariah screening is one service among others | No religious wording for the brand. Shariah screening appears in the feature list and the questions, not in headlines |
| 2026-12-31 | The owner confirms his PSX licence covers automatic collection and public display | PSX prices may appear on public pages. This replaces the block in D1 |
| 2026-12-31 | PSX is read once per trading day, soon after the market opens | Everyone sees the same saved result with its date and a link to PSX. Never write "Live" |
| 2026-12-31 | 37 articles are published under the name "NS-AFIA Research" | No other author, team or photo is shown |
| 2026-12-31 | Work happens on branches. The owner merges | Tonight's branch is `update/night-1` |
| 2026-12-31 | Later, not now: real payments, the AI assistant, putting the API online, Google sign-in keys | Pages must work calmly while the API is not reachable |
| 2026-12-30 | Eight update phases, 0 to 7, replace the earlier step numbers | See "Earlier step numbers" below |
| 2026-12-27 | **D1** PSX only at first | Still true for the market. Its ban on public PSX figures ended on 2026-12-31 |
| 2026-12-27 | **D2** Research and education. No automated buy, sell or hold signals | Still true |
| 2026-12-27 | **D3** English first, ready for Urdu | Still true: no text in images, no fixed-width text boxes |
| 2026-12-27 | **D4** A human approves financial and Shariah content before it is published | Still true |

Also still true: label every feature Available, Preview or Planned, and enforce access in the API.

## Phases

| Phase | Result | Status | Needs from the owner |
| --- | --- | --- | --- |
| 0 | Safe to deploy | **Done** 2026-12-30, commit `938e4f8`, on `main` | Apply migration `20261230000000_six_test_screening_and_memo_evidence`. Approve the Shariah text (D4) |
| 1 | Homepage and hero video | **Done** 2026-12-30, commits `f8004c6` and `194d321`, on `main`. Lighthouse mobile: performance 93, accessibility 100 | Approve the homepage text |
| 2 | Sign-in | **Built 2026-12-31 on `update/day-1`, waiting for review.** Sessions that renew, the same answer for every address, account page and emails. Tried in a real browser against a local test database | Review. Approve and apply migration `20261231120000_sessions_and_admin_changes`. Later: email account and sending domain, Google sign-in keys |
| 3 | Test deployment | **Prepared 2026-12-31, not deployed.** Health addresses, security headers, clean stop, release step for migrations, smoke script and [GO_LIVE.md](deployment/GO_LIVE.md). The container image was not built: Docker is not installed on this computer | Hosting accounts for the website, the API and the database. One fixed test address |
| 4 | Top 15 stocks, read once per trading day | **Built 2026-12-31, waiting for review.** Price history comes later | Review the table. Keep the PSX licence document on file |
| 5 | Research assistant | **First step built 2026-12-31, without AI:** the homepage question box finds prepared answers in published pages. The AI assistant is not started | Review the 60 question and answer drafts. Later: an AI account and a spending cap |
| 6 | Dashboards | **Built 2026-12-31, waiting for review.** Watchlist, notes, admin pages and the record of admin changes were tried with a real login on a local test database | Review the three previews and the test version. Approve and apply migrations `20261231000000_watchlist_and_notes` and `20261231120000_sessions_and_admin_changes`. Confirm the plan limits |
| 7 | Walkthrough video | Not started | Phase 6 approved first, so the video shows the real product |

The research section (articles) was added on 2026-12-31. It is not the research assistant of phase 5 and needs no AI.

## Built on 2026-12-31, waiting for the owner's review

All on branch `update/night-1`. Nothing here is merged. Setup commit: `3d3e09e`.

| # | Work | Look at |
| --- | --- | --- |
| 1 | Sign-in pages redesigned: sign in, register, verify email, forgot and reset password, email code | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/passwordless` |
| 2 | Research section: 37 articles in six categories, a methodology page, and the latest research on the homepage | `/research`, `/research/methodology` |
| 3 | The top 15 KSE-100 table shows real PSX numbers. Server code reads PSX once per trading day, checks the result and falls back calmly. The invented chart and the sample prices are removed | Homepage |
| 4 | Dashboards: one app shell in the site colours; Free, paid and admin homes; one shared list of plans, features and limits in `packages/plan-rules`, used by the pricing page, the dashboards and the API; the API reads role and plan from the database; watchlist and notes endpoints; admin overview, user search, and plan or role change for super admins | `/preview/free`, `/preview/investor`, `/preview/admin` |
| 5 | Documents: this plan and [docs/README.md](README.md). Old documents were removed from the repository and stay in the git history | This file |
| 6 | Clean-up of unused files. Also removed: the empty packages, the Python `services` scaffold, the empty infrastructure, test and migration folders, the placeholder files and Turbo | The commit list |
| 7 | Rounds of polish on public pages, sign-in pages and previews | The pages |

Not done by this work: the watchlist and notes migration is written but not applied; the API is not online, so sign-in and dashboards cannot be used on a public address yet.

## Built on 2026-12-31 in the day job, waiting for the owner's review

All on branch `update/day-1`. Nothing here is merged or deployed.

| # | Work | Look at |
| --- | --- | --- |
| 1 | A test version on one computer: database `ns_afia_test`, five test people, own ports, emails written to files, outside services off | `scripts/start-test.ps1 -Prepare` |
| 2 | Sign-in that works end to end: 15 minute access token, 30 day refresh token that changes at each use, sign out everywhere, the same answer for known and unknown addresses, limits on tries, branded emails | `/register`, `/login`, `/account` in the test version |
| 3 | Watchlist with today's price from the saved reading, notes with search and download, and a rule that an ended plan can read, download and delete but not add | `/watchlist`, `/notes` |
| 4 | Admin: record of every plan and role change (who, whose, old and new value, when), read only | `/admin/changes` |
| 5 | Company pages from the saved PSX reading, linked from the table and from articles | `/markets/<symbol>` |
| 6 | Homepage question box: prepared answers from published pages, no AI, fixed reply to advice questions | Homepage, "Ask a question" |
| 7 | Go-live preparation: health addresses, headers, smoke script, step-by-step guide | [GO_LIVE.md](deployment/GO_LIVE.md), `scripts/smoke.mjs` |
| 8 | `/data-sources`: where each figure comes from and when it is read | `/data-sources` |
| 9 | Two review rounds: the password is set with the email code, a session never lives past 90 days, an old refresh token ends its session, 10 wrong codes in an hour pause codes for that person; the watchlist and private notes are labelled Available | `apps/api/CLAUDE.md` |
| 10 | Follow-up on `update/day-2`: "Free-float market value (PKR million)" label, `/glossary` with 14 terms used by the question box, 8 digit codes with a daily limit, password reset in one database step, unconfirmed registrations end after 24 hours, a route without an access label is refused | `/glossary`, `apps/api/tests/access-labels.spec.js` |

Not done by this work: nothing is deployed; no migration was applied to the owner's database `kmi_30_dev`; real email and Google sign-in were not tried; the container image was not built.

## Next, in order

Each item needs no paid service unless it says so.

| Order | Phase | Work | Blocked by |
| --- | --- | --- | --- |
| 1 | — | Owner reviews `update/night-1` and merges what is approved | Owner |
| 2 | 0, 2, 6 | Apply the three waiting migrations to the local database, after a backup | Owner approval |
| 3 | 2 | Owner reviews sign-in and the account page in the test version (built on `update/day-1`) | Owner |
| 4 | 2 | A one-time command that makes the first super admin and writes it into the record of changes | — |
| 5 | 6 | Company page, second part: accounts and ratios with source and date, each Shariah test with its input, limit, result and source. The first part (price figures and research) is built | Fundamental data with a known source |
| 6 | 4 | Price history: save one closing price per stock per trading day, and show a graph after five points | A place to store one small file (free tiers exist) |
| 7 | 3 | Do the test deployment with [GO_LIVE.md](deployment/GO_LIVE.md): build the container image, run the release step, run the smoke script | Hosting accounts |
| 8 | 2 | Turn on email codes and Google sign-in on the test address | Email account, Google keys |
| 9 | 5 | Research assistant: reviewed answers first, keyword search first, refuses advice and predictions, 200 test questions | AI account, reviewer time |
| 10 | 7 | Walkthrough video with captions and a transcript | Phase 6 approved |

## Ideas kept from the older documents

Chosen because they are true, useful to a customer and need no paid service. Everything else in the old documents is either done, replaced by a decision above, or parked under "After the phases".

| Phase | Idea | From |
| --- | --- | --- |
| 2 | Password rules shown while typing; resend timer and "Use a different email" on the code screen; links to terms and privacy under the form | Build prompts, phase 2 |
| 2 | A session version of its own, so a plan or profile change does not sign the customer out | Architecture v2, sections 0 and 12 |
| 2 | Branded emails in HTML and plain text: code, welcome, password changed, new sign-in | Build prompts, phase 2 |
| 2 | Second sign-in step for admin accounts | Architecture v2, section 13 |
| 3 | Browser tests run in CI; restore from a backup is tested once before launch | Architecture v2, section 22 |
| 3 | Legal pages reviewed by a lawyer before launch. They are drafts today | Website blueprint, section 14 |
| 4 | An amber "Not updated since [date]" line when the saved result is more than five days old | Build prompts, phase 4 |
| 4 | Text links to PSX, opened in a new tab, never the PSX logo | Design system |
| 4 | Refresh the KMI-30 member list from PSX with its date; sector names and weights there were filled in by hand | Known issues |
| 5 | Start with keyword search; add meaning-based search only after database hosting is chosen | Architecture v2, section 20 |
| 5 | The assistant never calls a company Shariah compliant by itself; it points to the screening page and its date | Build prompts, phase 5 |
| 5 | `/methodology/shariah-screening`: the six tests in plain words, with the method version and date | Earlier step 3 |
| 6 | Every screen has loading, empty, error, out-of-date and "not on your plan" states. No number without a date and a source | Build prompts, phase 6 |
| 6 | The old cash-flow and macro risk panels were removed on 2026-12-31. Bring them back only with sourced figures | Known issues |
| 6 | Admin actions on plans and roles are written to a record that admins cannot edit | Architecture v2, section 13 |
| 6 | Admins cannot read a customer's private notes or portfolio unless support access is switched on and recorded | Architecture v2, section 5 |
| 7 | Record the real product only; captions on by default; the hero video pauses while the walkthrough plays | Build prompts, phase 7 |

## After the phases

These need a decision, a lawyer's answer or a paid service, so they wait.

| Work | Waits for |
| --- | --- |
| Company reports, valuations and ratings shown to customers | A Pakistani securities lawyer's written answer. They stay internal until then |
| Financial statements and full price history from a licensed feed | A provider choice and its cost |
| Real payments | A legal entity and a payment provider that accepts Pakistani businesses |
| A separate Python service for calculations and document reading | A phase that needs it |
| Urdu and Roman Urdu | An Urdu font choice and a translator |
| Supervised research agents, backtesting, other markets | Real data and results from the steps above |

## What the owner must do or decide

| # | Item | Needed for |
| --- | --- | --- |
| 1 | Review and merge `update/night-1` | Everything built on 2026-12-31 |
| 2 | Approve and apply the three migrations named in the phase table | Phases 0, 2 and 6 |
| 3 | Approve the Shariah text and confirm the 37 articles are approved for publication (D4) | Phases 0 and 1, research section |
| 4 | Confirm the plan limits chosen in `packages/plan-rules` | Phase 6, pricing page |
| 5 | Find a Pakistani securities lawyer: company reports, the published articles, legal pages | After the phases, launch |
| 6 | Choose hosting for the website, the API and the database, and a domain | Phase 3 |
| 7 | Create the email account with a verified sending domain, and the Google sign-in keys | Phase 2, second part |
| 8 | Name one finance reviewer and one Shariah reviewer | Phase 5, company pages |
| 9 | Choose the AI provider and a daily spending cap | Phase 5 |
| 10 | Update the links in `README.md`: some point to documents and folders that were removed on 2026-12-31 | Tidy documents |

## Earlier step numbers

The plan of 2026-12-27 used steps 1 to 11. They map to the phases like this.

| Earlier step | Outcome |
| --- | --- |
| 1 Next.js 16 upgrade and browser tests | **Done** 2026-12-27, commit `f4a931f` |
| 2 Site frame and homepage | Built 2026-12-27, saved in commit `2ddebd8`, then replaced by phase 1 |
| 3 Inner pages and pricing | Partly done in phases 1 and 6 (pricing, shared plan list). `/data-sources` and `/methodology/shariah-screening` are kept as ideas above |
| 4 Videos | Hero video done in phase 1. Walkthrough is phase 7 |
| 5 Public chatbot | Phase 5 |
| 6 Website launch | Phases 2 and 3 |
| 7 Accounts and the signed-in app | Phases 2 and 6 |
| 8 Market data | Phase 4. No longer blocked: see the decisions of 2026-12-31 |
| 9 Verified research | "After the phases". Still needs a lawyer's answer |
| 10 Portfolio, alerts, payments | Phase 6 marks them Planned. Payments are "After the phases" |
| 11 Agents and expansion | "After the phases" |

## Handing over

At the end of a piece of work, update the tables above and add one line to the log: date, phase, what works, what is not verified.

### Log

- 2026-12-27: plan created (commit `90c4001`). No step started.
- 2026-12-27: **Step 1 done** on branch `chore/next-16-upgrade`. Next 16.5.3, React 19.3.1, installed with pnpm. Works: 44 browser tests on 14 and 16, 47 API tests, type checks, lint, both builds. Sign-in, reload and sign-out work on both versions against the real API code with an in-memory user. Only visual change: `lucide-react` redrew two small homepage icons. Not verified: a successful sign-in with a real account, signed-in pages compared visually, Docker images, hosted CI. Left for later: `middleware.ts` is deprecated in favour of `proxy.ts`; CI does not run the browser tests, and the saved screenshots are Windows only.
- 2026-12-27: **Step 2 built** on branch `feat/public-website-redesign`. Header, footer, homepage, Inter, type and spacing tokens, status labels, 404 and public error page. Public pages became static and stopped calling the API; the session check moved to the sign-in and signed-in layouts. Works: 68 browser tests, the 7 code checks. Not verified: a real account, real phones, a screen reader, Safari and Firefox.
- 2026-12-30: the owner set update phases 0 to 7. **Phase 0 built** (commit `938e4f8`): dependencies updated, one address for site and API, correct KMI-30 list, honest "memo unavailable" state, six Shariah tests, API limits. Not verified: the migration on the owner's database, a real memo from the AI provider.
- 2026-12-30: **Phase 1 built** (commits `f8004c6`, `194d321`): new homepage with the hero video, top 15 table with sample data under a visible label, pricing, questions. Lighthouse mobile: performance 93, accessibility 100.
- 2026-12-31: **Night job on `update/night-1`**: the seven items in "Built on 2026-12-31" above. Waiting for the owner's review. The integrator's report holds the check results.
- 2026-12-31: **Structure cleaned** on `update/night-1`: old documents, empty packages, the Python scaffold, empty folders, placeholder files and Turbo removed. Works: 10 of 10 code checks, 166 API tests, 218 browser tests, both builds. Not verified: the container builds, which were edited but not run.
- 2026-12-31: **Went live** from `update/night-1`. On the first build the PSX reading failed on the hosting service, so the public table showed names without prices. **Round 2**: the page now records which step of a failed reading failed, the empty table says what happens next, the research list shows twelve articles at a time, Resources and the FAQ link to the research pages, and the Investor preview has the valuation tool. Works: 10 of 10 code checks, 219 browser tests, Lighthouse mobile 91, 94 and 90 for performance with accessibility 100. The failed reading was a closed connection during the build (`UND_ERR_SOCKET`); the running site read PSX about 20 minutes later and the table filled in. A dropped connection now gets one second try. Handover: [CONTINUE.md](CONTINUE.md).
- 2026-12-31: **Day job on `update/day-1`**: the nine items in "Built on 2026-12-31 in the day job" above. Works: 11 of 11 code checks, 212 API tests, 255 browser tests, both builds, and 15 browser tests that register, sign in and use the dashboards against the test database `ns_afia_test`. Not verified: anything on a hosting service, real email, Google sign-in with real keys, the container image (Docker is not installed on this computer).
- 2026-12-31: **Follow-up on `update/day-2`**: item 10 in "Built on 2026-12-31 in the day job" above. Works: 12 of 12 code checks, 221 API tests, both builds. Not verified: the full browser test run (stopped after 105 passing tests at the owner's request), the real-login browser tests, the smoke script and the look of the changed pages.
