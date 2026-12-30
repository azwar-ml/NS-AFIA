# NS-AFIA build plan

The single build order. It replaces the different phase, stage and track numbers in the other documents, which remain the source for detail.

**Current step: 2** · Last updated: 2026-12-27

**Goal:** a professional public website first, then the real product behind it, one working step at a time. The logo and colours stay as they are.

| Step | Work | Status | Needs from the owner |
| --- | --- | --- | --- |
| 1 | Next.js 16 upgrade and browser tests | **Done** | — |
| 2 | Site frame and homepage | **Built, awaiting approval** | Approve the homepage, including its Shariah text (D4) |
| 3 | Inner pages and pricing | Not started | Plan contents confirmed |
| 4 | Videos | Not started | Footage choice, script approval |
| 5 | Public chatbot | Not started | AI account, content reviewer, migration approval |
| 6 | Website launch | Not started | Hosting, domain, email, legal review |
| 7 | Accounts and the signed-in app | Not started | — |
| 8 | Market data | Blocked | **Signed data licence** |
| 9 | Verified research | Blocked | **Step 8 and a lawyer's advice** |
| 10 | Portfolio, alerts, payments | Not started | Legal entity, payment provider |
| 11 | Agents and expansion | Not started | Step 9 results |

**Update phases.** On 2026-12-30 the owner set eight update phases, 0 to 7. Where they differ from the steps above, the phases win.

| Phase | Work | Status |
| --- | --- | --- |
| 0 | Safe to deploy: dependencies, one address for site and API, correct KMI-30 list, honest memos, six Shariah tests, API limits | **Built on `update/phase-0`.** Waiting for the owner: run the migration, approve the Shariah text (D4) |
| 1 | Homepage and hero video | **Built on `update/phase-1`.** Lighthouse mobile on 2026-12-30: performance 93, accessibility 100. Open: the owner's approval of the Shariah wording (D4); the stock table (15 KSE-100 companies) shows sample data until phase 4 |
| 2 | Sign-in | Not started |
| 3 | Test deployment | Not started |
| 4 | Top 15 stocks | Not started |
| 5 | Research assistant | Not started |
| 6 | Dashboards | Not started |
| 7 | Walkthrough video | Not started |

Start now, because waiting time is outside our control: ask PSX and vendors for licence quotes, and find a Pakistani securities lawyer.

## Website steps

"Blueprint" is the [website blueprint](product/NS_AFIA_PUBLIC_WEBSITE_IMPLEMENTATION_BLUEPRINT.md). "Architecture" is [architecture v2](NS_AFIA_UPDATED_PRODUCT_ARCHITECTURE.md).

### Step 1: Next.js 16 upgrade and browser tests

- Add Playwright tests for the public pages, theme switch, mobile menu and signed-out redirect on version 14, then upgrade.
- No design or feature changes.
- Detail: Architecture section 19.
- **Done when:** the same tests pass before and after, all code checks and the build pass, and pages look unchanged in both themes.

### Step 2: Site frame and homepage

- Header, footer, type scale, Inter font, spacing, buttons, status labels, public 404 and error pages.
- Homepage in the Blueprint section 3 order. Leave out the video and article sections until they have content.
- Replace "Portfolio" in the navigation with "Demo", and the empty market strip with a trust strip.
- Replace the hand-drawn charts with real screenshots only where the screen is honest; otherwise keep a labelled illustration.
- Public pages stop waiting for the API session check.
- **Done when:** it meets the quality bar in `apps/web/CLAUDE.md`, works with the API off, and every claim matches the product.

### Step 3: Inner pages and pricing

- Product, features, technology, solutions, markets, demo, about, resources, FAQ and contact, each with its own purpose instead of the same card grid.
- Pricing: a clear selected state on Monthly/Annual (both buttons look the same today), equal cards, features on each card, and a real comparison table instead of "Capability 1, 2, 3".
- Plan data in one shared file. Paid plans stay "early access".
- New: `/data-sources` and `/methodology/shariah-screening`.
- **Done when:** no page is filler, each plan lists only real or clearly planned features, and page titles, sharing images and sitemap are complete.

### Step 4: Videos

- Hero: licensed footage graded to the current look, poster first, pause control, small mobile version.
- Overview video, 60–90 seconds. The app walkthrough waits until the app has a complete real workflow.
- Record each licence in `design/MEDIA_ASSET_REGISTRY.md`. Detail: Blueprint section 5.
- **Done when:** licences are on file, captions and transcript exist, and the page still loads fast on mobile.

### Step 5: Public chatbot

- Answers only from approved entries about the product and general finance, shows its sources, and refuses advice, price predictions and live prices.
- Start with keyword search; add semantic search after hosting with pgvector is chosen.
- Rate limits, daily spending cap, off switch, and a test set of at least 200 questions.
- Detail: Blueprint section 8, Architecture sections 6 to 8.
- **Done when:** it refuses every advice question in the test set, never cites a source it was not given, and stops at the cap.

### Step 6: Website launch

- Fix the sign-up takeover flaw; enable accounts, email and the contact form in staging.
- Remove invented content from the signed-in app: canned memos, false FAQ claims, the fixed score and risk panel, wrong company names. Require sign-in for stored prices.
- Limits on all endpoints, monitoring, backups with a tested restore, approved legal pages.
- **Done when:** a new visitor can register, verify, sign in, reset a password and send a message on the live site.

## Product steps

Split each into smaller steps when it becomes current.

- **7 Accounts and app:** NS-AFIA brand throughout, one dashboard, plan limits enforced in the API, longer sessions, knowledge assistant. Architecture sections 4, 5 and 12.
- **8 Market data:** licensed feed, sources and dates on every value, company pages, charts, watchlists. Architecture section 9.
- **9 Verified research:** Python calculations, full Shariah rules, checked claims, internal reports until legally cleared. Architecture sections 10 and 21.
- **10 Portfolio, alerts, payments:** Architecture sections 4 and 12.
- **11 Agents and expansion:** supervised agents, backtesting, Urdu, then other markets. Architecture section 10.

## Handing over between windows

At the end of a step, update the table and add one line below: date, step, what works, what is not verified.

### Log

- 2026-12-27: plan created. No step started.
- 2026-12-27: **Step 1 done** on branch `chore/next-16-upgrade`. Next 16.5.3, React 19.3.1, installed with pnpm. Works: 44 browser tests on 14 and 16 (`npm --prefix apps/web run test:e2e`), 47 API tests, type checks, lint, both builds. Sign-in, reload and sign-out work on both versions against the real API code with an in-memory user. Only visual change: `lucide-react` redrew two small homepage icons, so the four homepage baselines are from 16; the other eight are from 14. Not verified: a successful sign-in with a real account, signed-in pages compared visually, Docker images, hosted CI. Left for later: `middleware.ts` is deprecated in favour of `proxy.ts`; 5 lint warnings from a new React rule; CI does not run the browser tests, and the baselines are Windows only. Correction to Architecture section 19: version 16 does not change the host on the signed-out redirect.
- 2026-12-27: **Step 2 built, awaiting the owner's approval**, on branch `feat/public-website-redesign`, not committed. Header, footer, homepage, Inter, type and spacing tokens, status labels, 404 and public error page. Fixed first: the sign-in, sign-up, reset and contact forms put what was typed, including passwords, into the address if scripts had not loaded. Public pages are now all static and never call the API; the session check moved to the sign-in and signed-in layouts. The preview stays a labelled illustration because every app screen shows sample prices or invented scores. Works: 68 browser tests, the 7 code checks, sign-in journey against the real API code with an in-memory user. Not verified: a real account, real phones, a screen reader, Safari and Firefox. For step 3: pricing table headings are almost invisible in light theme; `/features` still says "Available" where the homepage says "Preview"; sign-up and contact lead to forms the API has switched off; form errors are too pale in light theme.
