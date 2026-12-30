# API reference

The NestJS API in `apps/api`. The source is the truth: this page is a map, checked against the controllers on 2026-12-31. The old KMI-30 Alpha reference is in the [archive](../archive/api/API_REFERENCE_LEGACY.md).

## Rules for every route

- The website calls every route under `/api` on its own address, and Next.js forwards it to the API. The API is not online yet.
- Sign-in is a cookie set by the API. "Signed in" below means a valid session; "Admin" means role `ADMIN` or `SUPERADMIN`; "Super admin" means `SUPERADMIN` only.
- The API decides access. It reads role and plan from the database on each request.
- Every route is limited per visitor: 100 requests a minute by default, fewer on sign-in routes. Above the limit the answer is 429.
- Errors: 400 for bad input, 401 when not signed in, 403 when the role or plan does not allow it, 404 for an unknown symbol, 503 when a provider or switched-off feature is not available.

## Accounts

| Route | Who | What |
| --- | --- | --- |
| `POST /auth/register` | Anyone | Start a new account. Needs accounts to be switched on (`AUTH_V2_ENABLED`) |
| `POST /auth/login` | Anyone | Sign in with email and password |
| `POST /auth/challenge/request`, `POST /auth/challenge/verify` | Anyone | Ask for and check an email code: verify email, sign in, reset password |
| `GET /auth/session` | Signed in | The current user, role and plan |
| `PATCH /auth/preferences` | Signed in | Save onboarding answers and preferences |
| `POST /auth/logout`, `POST /auth/logout-all` | Anyone, signed in | Sign out here, or everywhere |
| `GET /auth/google/status`, `/start`, `/link`, `/callback` | Anyone (`/link`: signed in) | Google sign-in. `status` says whether Google is set up; the page hides the button when it is not |
| `POST /public/inquiries` | Anyone | Contact form |

## Market and research data

| Route | Who | What |
| --- | --- | --- |
| `GET /stocks/kmi-30` | Anyone | KMI-30 member list from the database |
| `GET /stocks/all/paginated` | Anyone | Company list. At most 50 rows; `take` and `skip` must be whole numbers |
| `GET /stocks/:symbol` | Anyone | One company |
| `GET /stocks/:symbol/memo` | Signed in | `status: "AVAILABLE"` with the sections `executiveSummary`, `supportingEvidence`, `weakeningEvidence`, `nextChecks`, `riskFactors` and `valuationSummary`, or `status: "UNAVAILABLE"` with a `reason`: `INSUFFICIENT_EVIDENCE`, `NOT_CONFIGURED`, `PROVIDER_FAILED` or `OUTPUT_REJECTED`. No signal, price target or score |
| `GET /stocks/market/news` | Anyone | Headlines, refreshed at most every 15 minutes |
| `GET /stocks/market/macro` | Anyone | Returns 503: no verified source yet |
| `GET /stocks/shariah/summary`, `GET /stocks/shariah/non-compliant` | Signed in | Screening results with `methodologyVersion` and `methodologyDate`. Results from an older method count as `INSUFFICIENT_EVIDENCE` |

Prices in the local database are synthetic. The public stock table does not use these routes: the web server reads PSX itself, once per trading day.

## Admin

| Route | Who | What |
| --- | --- | --- |
| `GET /admin/inquiries` | Admin | Contact messages |
| `GET /admin/accounts` | Admin | Account list |
| `POST /stocks/sync/live`, `/sync/historical`, `/sync/psx-header` | Admin | Switched off or opt-in. The price sync route returns 503 |
| `POST /stocks/audit/shariah` | Admin | Run the screening on stored figures |
| `GET /stocks/admin/logs/latency` | Admin | Provider timing log |
| `GET /stocks/admin/logs/scraper` | Super admin | Data job log |
| `GET /health` | Anyone | Database reachable or not |
| `GET /health/gemini-ping` | Signed in | Whether the AI provider is configured. It does not call the provider |

## Built on 2026-12-31, waiting for the owner's review

| Route | Who | What |
| --- | --- | --- |
| `GET /account/entitlements` | Signed in | The plan that applies now, and each feature with its limit, from `packages/plan-rules` |
| `GET /admin/overview` | Admin | Counts for the admin home |
| `PATCH /admin/accounts/:id` | Super admin | Change a plan or a role |
| Watchlist and notes routes | Signed in | Private to their owner. They need migration `20261231000000_watchlist_and_notes`, which is not applied |

Read `apps/api/src/modules/subscriptions` and `apps/api/src/modules/admin` for the exact addresses and bodies of the newest routes.
