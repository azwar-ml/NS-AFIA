# NS-AFIA: Project Discovery and Architecture Audit

- **Date:** 2026-12-27
- **Repository:** `d:\KMI-30`, branch `main`, commit `2fad664`, plus two uncommitted changes (`README.md`, `tests/.gitkeep`)
- **Scope:** discovery only. No project file, dependency, schema, environment variable or database row was changed.
- **Paths:** relative to the repository root. `path:12` means line 12.

**How findings were established**

| Label | Meaning |
| --- | --- |
| Confirmed | Read directly in source, or observed by running a check or a read-only query. This is the default. |
| Inferred | Follows from the code, but was not exercised at runtime. Marked where used. |
| Unknown | Could not be verified; listed in [section 14](#14-what-could-not-be-verified) |

## Contents

1. [Executive summary](#1-executive-summary)
2. [Technology stack](#2-technology-stack)
3. [Repository structure](#3-repository-structure)
4. [Implemented versus incomplete](#4-implemented-versus-incomplete)
5. [Architecture and data flow](#5-architecture-and-data-flow)
6. [Public website](#6-public-website)
7. [Authentication and subscriptions](#7-authentication-and-subscriptions)
8. [Application, AI and financial intelligence](#8-application-ai-and-financial-intelligence)
9. [Database](#9-database)
10. [Security and technical debt](#10-security-and-technical-debt)
11. [Recommended architecture](#11-recommended-architecture)
12. [Roadmap](#12-roadmap)
13. [Final assessment](#13-final-assessment)
14. [What could not be verified](#14-what-could-not-be-verified)

---

## 1. Executive summary

NS-AFIA today is a **well-structured web application shell for PSX research, running on demonstration data, with no working AI**. The public site, the authentication code and the API skeleton are real. The parts that give the product its name (neuro-symbolic reasoning, autonomous agents, financial intelligence) do not exist yet beyond one prompt to one language model, and that model has been retired.

### The findings that matter most

| # | Finding | Why it matters |
| --- | --- | --- |
| 1 | **API keys were pushed to GitHub.** `.env.example` holds a Google-format Gemini key and a NewsAPI key. Both equal the keys in the local `.env`, and both are in commit `a51531c`, which is on `origin/main`. | Treat both as compromised. Revoke them. |
| 2 | **All market data in the local database is synthetic.** All 300 price rows match the demo seed's values or formula, and 90 fall on weekends. | Every price, change and ratio shown is fictional. `KNOWN_ISSUES.md` F01 says no fixture match was found; that is wrong. |
| 3 | **Live AI memos cannot work.** The code hardcodes `gemini-1.5-flash`, which Google shut down in September 2025. Every failure returns a canned memo. | The only AI feature always shows template text. |
| 4 | **Sign-up is switched off.** `AUTH_V2_ENABLED` is not set, and the migration it needs is not applied to the local database. Docker Compose does not pass the setting either. | New users cannot register, and the contact form fails too. |
| 5 | **There is no billing.** No payment library, checkout, webhook or entitlement check exists. | Pricing is presentation only, and says so. |
| 6 | **Account takeover flaw in sign-up.** Someone can pre-register another person's email and have their own password activated when the real owner verifies. | Must be fixed before sign-up is enabled. |
| 7 | **No agents, neuro-symbolic engine, knowledge graph or Python runtime.** `services/` contains only placeholders. | This is the main product gap. |
| 8 | **International equities and crypto are absent** from the code. The blueprint defers international markets to V2.0; crypto is not mentioned in the docs. | The stated scope and the written plan disagree. |

### Strengths worth keeping

- Honest labelling on the public site: planned features are marked as planned.
- Careful authentication design: hashed one-time codes, HttpOnly cookies, session invalidation, PKCE for Google.
- Shariah screening refuses to pass a company with missing evidence.
- Strict validation on historical price ingestion.
- Type checks and linters pass, and all 47 API tests pass.

### Do these first

1. Revoke and replace the Gemini and NewsAPI keys, then clear `.env.example`.
2. Do not commit the current `README.md` change. It adds what appears to be an administrator password in plain text (line 115).
3. Fix the sign-up takeover flaw before setting `AUTH_V2_ENABLED=true`.
4. Decide on a licensed PSX data source. Every intelligence feature depends on it.

---

## 2. Technology stack

| Layer | Technology | Status |
| --- | --- | --- |
| Web | Next.js 14.2.35 (App Router), React 18.3.1, TypeScript | In use |
| Styling | Tailwind CSS 3, custom CSS, Framer Motion | In use |
| Data fetching | TanStack Query 5, Axios 1.16.1 | In use |
| Charts | Recharts (radar chart); lightweight-charts (component exists but is never rendered) | Partial |
| API | NestJS 10.4.22, class-validator, Helmet, Passport JWT | In use |
| Database | PostgreSQL (Compose targets 16), Prisma 5.22.0 | In use |
| Cache | cache-manager with Redis adapter | Configured; nothing reads or writes the cache |
| Scheduling | `@nestjs/schedule` | Loaded; no scheduled jobs exist |
| AI | Google Gemini over REST | Broken: retired model |
| News | NewsAPI | Implemented, optional |
| Email | Resend, or a local file outbox for development | Implemented, not configured |
| Google sign-in | OAuth 2.0 with PKCE | Implemented, not configured |
| Python | `services/intelligence/pyproject.toml` with no dependencies | Scaffold |
| Monorepo | pnpm 10.11 workspaces, Turbo | pnpm in use; root scripts call npm and bypass Turbo |
| CI | GitHub Actions, `.github/workflows/verify.yml` | Defined; hosted runs not checked |
| Containers | Two Dockerfiles and `docker-compose.yml` | Defined; builds not checked |

### Unused dependencies

No import was found in application source for these:

- **Web:** `@hookform/resolvers`, `react-hook-form`, `zod`, `zustand`, `react-hot-toast`, `date-fns`, `clsx`, `tailwind-merge`, `class-transformer`, `class-validator`, and four `@radix-ui` packages.
- **API:** `jwt-decode`, `uuid`, `dotenv`. `class-transformer` has no direct import but Nest's validation pipe needs it, so keep it.

### Environment configuration (names only)

| Group | Variables | Local state |
| --- | --- | --- |
| Core | `DATABASE_URL`, `JWT_SECRET`, `API_PORT`, `WEB_URL`, `NEXT_PUBLIC_API_URL` | Database and JWT settings confirmed set |
| Providers | `GEMINI_API_KEY`, `NEWS_API_KEY`, `PSXDATA_API_URL` | Set |
| Accounts | `AUTH_V2_ENABLED`, `AUTH_CHALLENGE_SECRET`, `AUTH_MAIL_*`, `GOOGLE_*` | Not set |
| Ingestion | `ENABLE_VERIFIED_HISTORICAL_INGESTION` | Not set, so ingestion is off |
| No effect | `GEMINI_MODEL`, `JWT_EXPIRATION`, `LOG_LEVEL`, `ENABLE_SCRAPER`, `ENABLE_ML_TRAINING`, `ENABLE_GEMINI_MEMOS`, `ENABLE_SHARIAH_AUDIT`, `IMF_API_URL` | Never read by the code |

`apps/web/.env` also contains the database URL, JWT secret and provider keys, which the web app does not need.

---

## 3. Repository structure

264 tracked files, with substantial source code only in `apps/` and `database/`.

```text
apps/
  web/src/
    app/(marketing)/    Public site: home page plus 18 content pages from one route
    app/(auth)/         login, register, verify-email, passwordless, forgot/reset password
    app/(workspace)/    onboarding, portfolio (redirect only), terminal
    app/(terminal)/     dashboard, market-overview, news, shariah, ai-committee, health, support, account, settings
    app/(admin)/        admin, admin/inquiries
    components/ hooks/ context/ lib/ styles/ types/
  api/src/
    main.ts             Startup, CORS, origin check, validation
    modules/auth/       Login, sign-up, codes, Google, roles, account
    modules/market/     Stocks, data ingestion, Shariah, Gemini memos, news
    modules/health/
    modules/{billing,subscriptions,portfolios,risk,valuation,...}/   Placeholder folders
  api/tests/            Two test files, 47 cases
database/               Prisma schema, two migrations, two seeds
services/               intelligence, ingestion, workers: placeholders only
packages/               ui, types, contracts, config: a package.json each, no code
infrastructure/docker/  API and web Dockerfiles
scripts/                Dev launcher, admin account tool, Prisma generation, auth integration test
docs/                   Blueprint, architecture, earlier audits, phase reports
```

**Entry points:** `apps/web/src/app/layout.tsx`, `apps/web/src/middleware.ts`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `scripts/start-dev.ps1`.

**Documentation drift**

- `docs/development/REPOSITORY_MAP.md` lists `app/page.tsx`, and `/markets` and `/faq` pages under the terminal. Those files no longer exist there.
- `README.md` states a 24-hour token; the code issues 30-minute sessions (`auth.service.ts:15`).
- `README.md` calls `.github/workflows` and `apps/api/tests` placeholders; both have content.

---

## 4. Implemented versus incomplete

| Capability | Status | Evidence |
| --- | --- | --- |
| Public website | **Implemented** | `app/(marketing)`, `components/public-site` |
| Password login, sessions, roles | **Implemented** | `auth.service.ts`, `jwt.strategy.ts`, `roles.guard.ts` |
| Sign-up, email codes, password reset | **Built, switched off** | `account-flows.service.ts:14`; flag unset, migration not applied locally |
| Google sign-in | **Built, not configured** | `google.controller.ts:21` |
| Onboarding, preferences | **Built, switched off**; saved preferences are not used elsewhere | `onboarding.tsx`, `account.controller.ts:118` |
| Contact form and admin review | **Built, switched off** | `account.controller.ts:134` |
| Company list, search, details | **Implemented, on synthetic data** | `stocks.service.ts` |
| Live prices | **Not implemented**; always returns 503 | `stocks.service.ts:173` |
| Historical price ingestion | **Built, switched off**; no approved provider | `data-engine.service.ts:39` |
| KMI-30 constituent sync | **Partial**; has correctness bugs (section 10) | `data-engine.service.ts:93` |
| Shariah screening | **Partial**; real rules, no input data | `shariah.service.ts` |
| AI memos | **Broken**; falls back to canned text | `intelligence.service.ts:123`, `:282` |
| "AI Committee" | **Label only**; one memo viewer, no committee | `ai-committee/page.tsx` |
| News | **Partial**; NewsAPI with keyword sentiment | `data-sources.service.ts:43` |
| Macro indicators | **Not implemented**; always returns 503 | `data-sources.service.ts:86` |
| DCF valuation | **Illustration**; fixed cash flow of 1,000 for every company | `dcf-slider-lab.tsx:32` |
| Macro risk matrix | **Mockup**; fixed scores | `macro-risk-matrix.tsx:29` |
| Dashboard score | **Mockup**; fixed at 7.2, labelled illustrative | `dashboard/page.tsx:85` |
| Portfolio | **Not implemented**; `/portfolio` redirects | `(workspace)/portfolio/page.tsx` |
| Watchlists, alerts, saved memos, reports | **Not implemented**; some tables exist unused | `schema.prisma:325`, `:347` |
| Subscriptions, payments | **Not implemented** | No payment code found |
| Agents, orchestration, RAG, knowledge graph | **Not implemented** | `services/intelligence/src/*/.gitkeep` |
| Forecasting, backtesting, machine learning | **Not implemented**; tables only | `schema.prisma:419` |
| International equities, crypto | **Not implemented** | No code found |

---

## 5. Architecture and data flow

### Current system

```mermaid
flowchart LR
  B[Browser] --> N[Next.js web]
  B -->|REST with session cookie| A[NestJS API]
  A --> P[(PostgreSQL)]
  A -.->|retired model| G[Gemini]
  A -.->|on demand| W[NewsAPI]
  A -.->|admin action| X[PSX index ZIP]
  A -.->|disabled| H[Historical price feed]
  A -.->|not configured| M[Resend / Google]
  S[Python services: placeholders, not connected]
```

Next.js serves pages and holds no business logic. The browser calls the API directly through `apps/web/src/lib/api.ts`. The API owns all data access.

### The user journey today

| Step | What happens | Local state |
| --- | --- | --- |
| 1. Public site | Static content; also calls `GET /auth/session` on every page | Available |
| 2. Registration | `POST /auth/register` creates a user with a pending password, then emails a code | **Off**: returns 503 |
| 3. Verification | `POST /auth/challenge/verify` activates the password and sets the session cookie | **Off** |
| 4. Login | `POST /auth/login` checks bcrypt and sets a 30-minute cookie | Existing users only; not tried |
| 5. Onboarding | Eight steps saved to `AuthProfile.preferences` | **Off** |
| 6. Subscription | No step exists; users default to `FREE` | Not built |
| 7. Dashboard | `GET /stocks/kmi-30` reads PostgreSQL | Synthetic data |
| 8. Analysis | `GET /stocks/:symbol`; the DCF runs in the browser on fixed inputs | Partial |
| 9. AI processing | `GET /stocks/:symbol/memo` checks for a stored memo, then calls Gemini | Canned text |
| 10. Results | Shown on screen; only successful memos are stored | None stored |

### Where data lives

| Data | Location |
| --- | --- |
| Accounts, roles, tiers | `User`, `AuthProfile` |
| Verification codes (hashed) | `VerificationChallenge` |
| Session | `nsafia_session` HttpOnly cookie; no session table |
| Market data | `Company`, `Price`, `KMI30Index`, `CompanyFundamental` |
| Shariah results | `ShariaCompliance` (latest result only, no history) |
| Memos | `AIMemo`, `Recommendation`, reused for 24 hours |
| Contact messages | `ContactInquiry` |
| Browser storage | Site theme (`localStorage`), email during verification (`sessionStorage`) |

### API inventory

| Endpoint | Access |
| --- | --- |
| `GET /`, `GET /health` | Public |
| `GET /health/gemini-ping` | Signed in |
| `POST /auth/register`, `/auth/login`, `/auth/challenge/request`, `/auth/challenge/verify` | Public, rate limited |
| `GET /auth/google/status`, `/start`, `/callback` | Public |
| `GET /auth/google/link`, `GET /auth/session`, `PATCH /auth/preferences`, `POST /auth/logout-all` | Signed in |
| `POST /auth/logout` | Public |
| `POST /public/inquiries` | Public, rate limited |
| `GET /admin/inquiries`, `GET /admin/accounts` | Admin |
| `GET /stocks/kmi-30`, `/stocks/all/paginated`, `/stocks/:symbol`, `/stocks/market/news`, `/stocks/market/macro` | Public, **no rate limit** |
| `GET /stocks/:symbol/memo`, `/stocks/shariah/summary`, `/stocks/shariah/non-compliant` | Signed in, **no rate limit** |
| `POST /stocks/sync/live`, `/sync/historical`, `/sync/psx-header`, `/audit/shariah` | Admin |
| `GET /stocks/admin/logs/latency` | Admin |
| `GET /stocks/admin/logs/scraper` | Superadmin (no such user exists locally) |

---

## 6. Public website

- **Pages:** home, product, features, technology, solutions (plus four audience pages), markets, pricing, demo, about, resources, contact, FAQ, privacy, terms, risk disclosure. All but the home page come from `content.ts` through `(marketing)/[...page]/page.tsx`.
- **Positioning:** "Research Pakistan's equity markets", an evidence-first research tool. The site states there is no trade execution.
- **Research and architecture:** `/technology` presents a six-step approach and marks neural, graph and symbolic reasoning as planned.
- **Interactive demo:** `showcase.tsx` uses fixed illustrative charts, labelled as such.
- **Design:** dark green and mint identity, light and dark themes, skip link, keyboard-friendly menu. Documented in `docs/design/DESIGN_SYSTEM.md`.
- **SEO:** sitemap and canonical metadata exist. Crawling is disallowed until `NEXT_PUBLIC_SITE_URL` is set (`robots.ts`).

**Issues**

- **Two brands.** The public site is NS-AFIA; the signed-in sidebar says "KMI-30 Alpha v4.0" (`sidebar.tsx:86`), in a different visual style.
- Privacy, terms and risk pages are marked as drafts for professional review.
- There is no public documentation, blog or roadmap page.
- The positioning is PSX only and does not mention international equities or crypto.

---

## 7. Authentication and subscriptions

### Authentication design

```mermaid
sequenceDiagram
  participant U as User
  participant A as API
  participant D as PostgreSQL
  U->>A: Register (email, password, name, terms)
  A->>D: Create user, store pending password hash
  A-->>U: Six-digit code by email
  U->>A: Verify code
  A->>D: Activate password, mark email verified
  A-->>U: 30-minute HttpOnly session cookie
```

| Area | Implementation |
| --- | --- |
| Provider | Built in-house in NestJS; no external identity service |
| Passwords | bcrypt cost 10; minimum 10 characters with letters and numbers |
| Codes | Six digits, stored as HMAC, 8-minute expiry, 5 attempts, 60-second resend delay |
| Session | HS256 JWT in an HttpOnly, SameSite=Lax cookie; Secure in production |
| Revocation | Token carries the user's `updatedAt`; any change to the user row ends all sessions |
| Password reset | By emailed code; ends existing sessions |
| Google | Authorization code with PKCE, nonce and signature checks; no automatic linking |
| Roles | `USER`, `ADMIN`, `SUPERADMIN`, enforced in the API by `RolesGuard` |
| Protected pages | Middleware checks for the cookie, `ProtectedRoute` checks the session, the API enforces access |
| Cross-site requests | Unsafe requests with a session cookie must come from `WEB_URL` (`main.ts:19`) |

### Limitations

- Existing password users have no verified email, so reset and passwordless sign-in do not work for them unless they link Google.
- Sessions end after 30 minutes with no renewal, even for active users.
- No MFA, device list, self-service account deletion, profile image or name/email editing. The onboarding "Display name" is saved as a preference and does not update the user's name.
- Theme, currency, time zone and risk preferences are saved but have no effect.
- Admins can view accounts but cannot suspend, verify or change them.

### Subscriptions

| Question | Answer |
| --- | --- |
| Is pricing functional? | No. It is display only, and the page says so (`pricing.tsx:18`). |
| Payment gateway, checkout, renewals, invoices? | None |
| Database support? | `User.tier` and a `Subscription` table with limits and features. No payment, invoice, plan or usage tables. |
| Are limits enforced? | No. `maxMemos`, `maxAlerts` and `features` are never read. |
| Is tier checked anywhere? | No. It is copied into the token and shown on the account page. |

**Inconsistencies to settle before building billing**

- The site offers Free, Investor (PKR 1,999), Professional (PKR 5,999) and Enterprise. The database knows `FREE`, `PRO` and `INSTITUTIONAL`.
- Annual pricing on the site is 12 times monthly. The blueprint proposes a 20% discount.
- Tier is stored in both `User` and `Subscription`, with nothing keeping them in step.

---

## 8. Application, AI and financial intelligence

### What a signed-in user sees

| Page | Real | Not real |
| --- | --- | --- |
| `/dashboard`, `/terminal` | Company list, details, screening status | Score, DCF inputs, macro risk. The two pages are near duplicates. |
| `/market-overview` | Database search and listing | Full PSX coverage: only 10 companies exist |
| `/ai-committee` | Memo viewer | The committee |
| `/shariah` | Totals from stored results | The review list omits company names |
| `/news` | NewsAPI when available | Macro section always unavailable |
| `/health` | Database check | Provider status reflects configuration only |
| `/admin` | Sync and audit buttons, logs | Latency log is always empty because nothing writes it |

### The AI workflow

```mermaid
flowchart TD
  R[Request memo] --> C{Company exists?}
  C -->|no| M[Canned memo]
  C -->|yes| K{Stored memo under 24h old?}
  K -->|yes| O[Return it]
  K -->|no| G[One prompt to gemini-1.5-flash]
  G -->|success| S[Store and return]
  G -->|any failure| M
```

There is one provider, one prompt and one call. There are no tools, planning, memory, multiple agents, evidence retrieval or verification.

**Problems in this path** (all in `intelligence.service.ts` unless noted)

| Problem | Evidence |
| --- | --- |
| The model is retired. Google's changelog records the shutdown on 29 September 2025. | `:123` |
| `GEMINI_MODEL` is ignored, so configuration cannot fix it. | `:123` |
| The prompt asks for WACC, fair value, peers, technicals and macro, but supplies almost none of that data. A working model would have to invent them. | `:154`, `:185` |
| Output is parsed loosely. The signal, confidence and prices are not validated. | `:214` |
| **The prompt contradicts the product's own rule.** It sends the raw compliance flag, so companies shown as "Unverified" are described to the model as "COMPLIANT". With current data it would also send ratings such as 95/5. | `:175`, `:178` |
| **Any unknown symbol gets a positive memo**: "High-quality PSX stock. Fundamentals strong." | `:252`, `:347` |
| Canned memos contain invented prices, fair values and text such as "Attractive entry levels for long-term investors". The web app hides the signal badge but still shows this text. | `:289`; `intelligence-memo.tsx:39` |
| Every memo, including canned ones, says it "is generated by Gemini AI". | `intelligence-memo.tsx:109` |
| No request timeout, and token counts and cost are never recorded. | `:121` |

### Symbolic reasoning

The Shariah screen is the only deterministic rule engine. It checks three ratios:

| Rule in code | Limit |
| --- | --- |
| Debt / total assets | at most 33% |
| Non-halal income / revenue | at most 5% |
| Illiquid assets / total assets | at least 25% |

**Assessment**

- The 33% debt limit matches the SECP's 2026 revision, down from 37%.
- PSX's published screening has further tests that are missing: core business activity, non-compliant investments to total assets, and net liquid assets per share against price.
- With no business-activity test, a conventional bank with good ratios would pass.
- Local fundamentals contain no total assets, debt, non-halal income or illiquid assets. Every company therefore resolves to "insufficient evidence". That is the correct result, but it means the screen has nothing to work on.
- Results carry no rule version, reporting period or source.

This is a sound starting point for a symbolic layer. It is not neuro-symbolic: no neural output is ever tested against a rule.

### Data quality

| Check on the local database | Result |
| --- | --- |
| Latest-day prices identical to `seed-with-data.ts` | 10 of 10 |
| Earlier prices matching the seed's fixed formula (open 0.99, high 1.02, low 0.98 of close) | 290 of 290 |
| Price rows dated on a weekend | 90 of 300 |
| Date range | 19 April to 18 May 2026 |
| Companies in "KMI-30" | 10 |
| Fundamentals with a recorded source | 0 of 10 |

**Company identities are wrong in both seeds**

| Symbol | Seeded as | Correct |
| --- | --- | --- |
| HBL | "The Hongkong and Shanghai Banking Corporation" | Habib Bank Limited |
| TRG | Tariq Glass Limited | TRG Pakistan Limited |
| SBL | Soneri Bank Limited | Soneri trades as SNBL |
| UNITY | Unilever Pakistan Limited | Believed to be Unity Foods; confirm against PSX |

HBL and MCB are conventional banks, yet are seeded into a Shariah-compliant index.

---

## 9. Database

The schema defines 22 models. The local database has 19 of them: `AuthProfile`, `VerificationChallenge` and `ContactInquiry` are missing because the second migration has not been applied.

```mermaid
erDiagram
  User ||--o| AuthProfile : has
  User ||--o{ VerificationChallenge : has
  User ||--o| Subscription : has
  User ||--o{ SavedMemo : saves
  User ||--o{ UserAlert : sets
  User ||--o{ APILog : generates
  Company ||--o{ Price : has
  Company ||--o| KMI30Index : in
  Company ||--o| KSE30Index : in
  Company ||--o| CompanyFundamental : has
  Company ||--o| ShariaCompliance : has
  CompanyFundamental ||--o| DCFAnalysis : has
  DCFAnalysis ||--o{ DCFSensitivity : has
  AIMemo ||--o| Recommendation : has
  AIMemo ||--o{ SavedMemo : saved_as
```

Standalone tables: `ContactInquiry`, `ScraperLog`, `GeminiPingLog`, `MLModel`, `ModelPrediction`.

| Group | Local rows |
| --- | --- |
| Users | 5: one admin, four standard |
| Company, KMI-30 index, fundamentals, Shariah | 10 each |
| Prices | 300 |
| Subscription | 1 |
| Gemini ping log | 13, latest July 2026; no current code writes to it |
| All other tables | 0 |

### Schema issues

| Issue | Consequence |
| --- | --- |
| `AIMemo.companyId`, `ModelPrediction.modelId` and `UserAlert.symbol` have no foreign key | Orphaned records |
| One fundamentals row per company, no reporting period | No history, trends or point-in-time analysis |
| `Price` has no source, currency or adjustment field | Real and synthetic data cannot be told apart |
| Money stored as floating point | Rounding errors, unsuitable for portfolios or billing |
| Index tables hold current members only | Backtests would suffer survivorship bias |
| `ShariaCompliance` is overwritten on each audit | No audit trail |
| `complianceRating` is documented as 0–5 but holds 58–95 locally | Inconsistent API output |
| `Company` has no exchange, currency, asset class or ISIN; `symbol` is globally unique | Cannot support international equities or crypto |
| No portfolio, transaction, watchlist, organization, payment, document or agent-run tables | Needed for the target product |

---

## 10. Security and technical debt

### Security findings

| ID | Severity | Finding | Evidence |
| --- | --- | --- | --- |
| S1 | **Critical** | Gemini and NewsAPI keys matching the local ones are committed and on `origin/main` | `.env.example:25`, `:34`; commit `a51531c` |
| S2 | **High** | An apparent admin password is in the uncommitted README change | `README.md:115` |
| S3 | **High** once sign-up is on | Account takeover through pre-registration, explained below | `account-flows.service.ts:67`, `:130` |
| S4 | **High** | No rate limit on market, news or memo endpoints. A global limit is configured, but only some auth and contact routes apply it | `app.module.ts:26`; `ThrottlerGuard` used only in auth |
| S5 | Medium | Page size is unbounded on a public endpoint, and invalid numbers are not rejected | `stocks.controller.ts:29` |
| S6 | Medium | Any signed-in user can trigger AI provider calls with no quota | `stocks.controller.ts:47` |
| S7 | Medium | Rate limits use the connection's IP with no proxy setting, so behind a load balancer all users could share one limit (inferred) | `main.ts` |
| S8 | Medium | Local JWT secret reads like a phrase rather than random data. Startup does not check its strength | `auth.module.ts:24` |
| S9 | Medium | The PSX ZIP download has no timeout, size or row limit | `data-engine.service.ts:102` |
| S10 | Low | Registration reveals whether an email is in use. Login timing may too | `account-flows.service.ts:82`, `auth.service.ts:24` |
| S11 | Low | The web app sets no Content Security Policy or HSTS header | `next.config.js:13` |
| S12 | Low | No audit log of admin or sign-in activity | No writer found |

**S3 in detail**

1. An attacker registers the victim's email with a password the attacker chose. It is stored as pending.
2. The victim tries to register and is told to "request another verification code".
3. The victim enters the emailed code, which activates **the attacker's** password.
4. The attacker can now sign in to the victim's account.

This was found by reading the code and was not exploited. A fix is to have the user set the password after verifying the code.

No raw SQL built from user input and no unsafe HTML injection was found.

### Broken or misleading behaviour

| ID | Finding | Evidence |
| --- | --- | --- |
| B1 | A failed KMI-30 sync reports success: the download error is swallowed and an empty list returned | `data-engine.service.ts:152`, `stocks.service.ts:203` |
| B2 | KMI-30 and KSE-30 files are merged, and the first 30 rows become "KMI-30" with equal weights | `data-engine.service.ts:116`, `:178` |
| B3 | Reordering rankings can violate the unique constraint; the error is only logged | `data-engine.service.ts:179`, `:192` |
| B4 | Market search is case-sensitive, so "hbl" does not match HBL (inferred from Prisma's PostgreSQL default) | `stocks.service.ts:68` |
| B5 | An unknown symbol raises a generic error, giving a 500 instead of 404 | `stocks.service.ts:130` |
| B6 | The DCF result is a total for a made-up cash flow, shown in PKR beside a share price | `dcf-slider-lab.tsx:32` |
| B7 | The in-app FAQ makes false claims: live prices every 60 seconds, ML models trained on PSX data, ratings from 1 to 100 | `faq-accordion.tsx:150`, `:170`, `:190` |
| B8 | News errors display "Using cached data" when there may be none | `news/page.tsx` |
| B9 | The Gemini check button reads "Pinging..." before it is clicked (inferred from TanStack Query 5 behaviour) | `health/page.tsx:122` |
| B10 | "View Documentation" links to `#`, and support uses a `kmi30.com` address | `support/page.tsx:59` |
| B11 | Missing price history appears as a 0% change | `stocks.service.ts:284` |

### Performance and scalability

- Nothing is cached on the server. Public endpoints query PostgreSQL every time, and each news request calls NewsAPI.
- "Load more" refetches the whole list from the start (`market-overview/page.tsx:22`).
- Memo generation runs inside the web request. It needs a background job queue.
- Rate limits are held in process memory, so they will not work across several API instances.

### Deployment readiness

- Compose does not pass any account, email or Google setting, so sign-up is always off in containers.
- No migration step exists in the Dockerfiles or Compose, and neither app has a container health check.
- No deployment target, monitoring, error tracking, structured logging or automated backup was found.
- No web or end-to-end tests run in CI. `scripts/test-phase02a.cjs` covers sign-up but is run by hand.

### Checks run for this audit

| Check | Result |
| --- | --- |
| API and web type checks | Passed |
| API and web linting | Passed |
| API tests | 47 of 47 passed |
| Local database inspection | Read-only transactions; counts, roles and market data only |
| Production builds, containers, browser testing | Not run |

The tests use mocked database and provider objects. They do not show that the product works end to end.

---

## 11. Recommended architecture

**Principle:** keep the current structure as a modular monolith, and add one Python service for intelligence. Do not rebuild and do not split into microservices.

```mermaid
flowchart TD
  WEB[Next.js: site, terminal, admin] --> API[NestJS: accounts, billing, portfolios, access control]
  API --> PG[(PostgreSQL)]
  API --> Q[Job queue on Redis]
  Q --> ING[Ingestion workers]
  Q --> INT[Python intelligence service]
  SRC[Licensed market data, filings, news, macro] --> ING
  ING --> VAL[Validation and lineage] --> PG
  ING --> OBJ[(Original documents)]
  INT --> CALC[Deterministic calculations]
  INT --> LLM[Language model through a provider layer]
  CALC --> RULES[Versioned rule engine]
  LLM --> RULES
  RULES --> VER[Verify, or abstain]
  VER --> PG
```

### Key decisions

| Decision | Recommendation | Reason |
| --- | --- | --- |
| Backend language | Keep NestJS for the product, Python for intelligence | The blueprint suggests FastAPI for the backend, but accounts and access control are already built in NestJS |
| Agents | Start with one orchestrated workflow with typed tools | The blueprint itself says its 18 roles need not be 18 agents |
| Numbers | Calculated by code, never by the language model | Reproducible and testable |
| Neuro-symbolic core | Every model claim must pass versioned rules and cite evidence, or be withheld | This is the product's real differentiator |
| Knowledge graph | Begin with relational tables | Add a graph database only when queries require it |
| Instruments | Add exchange, currency and asset class early | Cheap today, costly after data accumulates |
| Entitlements | One plan and feature table, enforced in the API | Replaces the duplicated tier fields |

### What "neuro-symbolic" should mean here

1. **Neural:** the model extracts facts from filings and drafts hypotheses, as structured output.
2. **Symbolic:** rules check data sufficiency, accounting identities, sector limits and Shariah criteria.
3. **Integration:** conflicts change the result by lowering confidence, forcing a revision or causing abstention.
4. **Trace:** each conclusion stores its evidence, rules applied, and model and prompt versions.
5. **Proof:** the combined system is measured against the model alone and the rules alone.

---

## 12. Roadmap

Phases are ordered by dependency. Durations are omitted because team size and data licensing are unknown.

### Phase 0: Contain and correct

- Revoke both exposed keys, clear `.env.example`, and decide whether to clean Git history.
- Remove the password from `README.md` and change it.
- Replace canned memos with a clear "analysis unavailable" state, including for unknown symbols.
- Correct the false FAQ claims and the company names.
- Label or remove the synthetic local data.

**Done when:** no secret is in the current files, exposed ones are revoked, and nothing invented is presented as analysis.

### Phase 1: Usable foundation

- Fix the sign-up takeover flaw, then apply the account migration to an approved database and configure email.
- Rate limit all endpoints, bound page sizes and add per-user AI quotas.
- Fix B1 to B5. Unify the brand and merge the two dashboards.
- Add end-to-end tests to CI, a staging environment, error tracking and backups.

**Done when:** a new user can register, verify, sign in and reset a password in staging.

### Phase 2: Trustworthy data

- Secure a licensed PSX source. **This is the critical dependency.**
- Extend the schema: instruments, source and lineage, reporting periods, corporate actions, historical index members, decimal money.
- Build scheduled ingestion with retries and freshness monitoring.
- Load real fundamentals for a small set of companies first.

**Done when:** every displayed number traces to a source, date and unit.

### Phase 3: First real intelligence

- Create the Python service with tested ratio, valuation and risk calculations.
- Complete the Shariah criteria, with rule versions and history.
- Move to a supported model behind a provider layer with validated structured output.
- Deliver **one** complete workflow: an evidence-backed company memo with rule checks and abstention.

**Done when:** the memo beats a model-only baseline on a fixed evaluation set.

### Phase 4: Personal product

- Watchlists, portfolios with a transaction ledger, alerts, saved and exported research.
- Background generation with progress display.

**Done when:** users can track holdings and are alerted to changes that affect them.

### Phase 5: Commercial launch

- Align plans, build entitlements and usage metering, then add a payment provider.
- Complete legal review, including whether buy/sell signals need SECP authorization.
- Security review and load testing.

**Done when:** a user can pay, receive access, cancel and get an invoice.

### Phase 6: Autonomy and expansion

- Scheduled monitoring, event-triggered analysis, additional agents, backtesting and controlled learning.
- International equities, then selected crypto, each with its own data, valuation and Shariah rules.

### Decisions needed from the owner

1. **Data:** which PSX provider, and what redistribution rights?
2. **Scope:** PSX first, or all three markets? The recommendation is PSX first.
3. **Signals:** will the product publish buy/sell signals, or research only? This affects the regulatory position.
4. **Audience:** individual investors or institutions first?
5. **Name:** retire "KMI-30 Alpha" from the product?

---

## 13. Final assessment

### What NS-AFIA is

A research prototype with a credible public site, a good authentication design and a tidy API. Its data is synthetic, its AI feature does not run, and its account creation is switched off. It demonstrates **how the product would look**, not yet **what it would know**.

### What it should become

A PSX research product whose conclusions can be checked: licensed data, calculations done by code, models that read and explain, and explicit rules that can overrule them. The strongest position is being the tool that shows its evidence and says when it does not know. The existing Shariah safeguard already behaves this way.

### The gap

| Dimension | Today | Needed | Gap |
| --- | --- | --- | --- |
| Public site | Built and honest | Legal review, single brand | Small |
| Accounts | Built, switched off | Fix the flaw, activate | Small |
| Terminal | Shell with mock panels | Real panels, portfolios | Medium |
| Operations | CI and container definitions | Staging, monitoring, backups | Medium |
| Billing | None | Plans, payments, entitlements | Large |
| Market data | Synthetic, 10 companies | Licensed, traceable, historical | **Very large** |
| Financial analysis | Three ratios, no inputs | Tested valuation and risk tools | **Very large** |
| Neuro-symbolic AI | None | Integrated and measured | **Very large** |
| Autonomous agents | None | Orchestrated and supervised | **Very large** |

### Verdict

**Extend; do not rebuild.** The application layer is a sound base. The intelligence layer has to be built from the beginning, and it depends on data the project does not yet have. The largest risk is adding more interface, or more agents, before there is trustworthy data beneath them.

Recommended next milestone: **one real memo, for a handful of real companies, with every number sourced and every rule shown.**

---

## 14. What could not be verified

- Whether the GitHub repository is public, and whether the exposed keys are still active. They were not tested.
- Whether the README string is the current admin password. It was not tried.
- Whether hosted CI has run or passed.
- Production builds, container builds, and page behaviour in a browser.
- Real calls to Gemini, NewsAPI, PSX, Resend or Google, and Redis behaviour.
- Whether the PSX index ZIP still exists in the format the parser expects.
- Known vulnerabilities in dependencies. No advisory scan was run.
- Any deployed environment. None was found in the repository.
- Data licensing and regulatory status.

### External sources

- [Gemini API changelog](https://ai.google.dev/gemini-api/docs/changelog): model shutdown
- [SECP press release on Shariah screening, February 2026](https://www.secp.gov.pk/wp-content/uploads/2026/03/Press-Release-Feb-26-SECP-Revises-Shariah-Screening-Criteria-for-PSX-KMI-All-Share-Index.pdf): 33% debt limit
- [PSX Islamic capital market](https://www.psx.com.pk/psx/resources-and-tools/islamic-capital-market): screening tests
- [Pakistan Stock Exchange listings](https://stockanalysis.com/list/pakistan-stock-exchange/): company names

These were read through search result summaries, not opened in full. Check the originals before relying on them.
