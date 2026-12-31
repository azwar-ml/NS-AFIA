# API (NestJS)

Modules with real code: `auth`, `market`, `health`, and, built on 2026-12-31 and waiting for the owner's review, `subscriptions` (plans, limits and the feature guard), `watchlist`, `notes` and `admin`.

## Conventions

- Controller → service → Prisma. Validate every body and query with a DTO class; inline types are not validated at runtime.
- Every route says who may call it: `@Public()`, `@SignedIn()` or `@Roles([...])` with `JwtAuthGuard` and `RolesGuard`. `AccessLabelGuard` runs before every route and refuses one that has no label (`tests/access-labels.spec.js` checks every controller). Filter private data by its owner.
- A module calls another module's service, not its tables.
- External calls need a timeout and a size limit. On failure return an honest error, never sample data.
- Bound every page size. Rate limit every public or costly endpoint.
- The API decides access. Role and plan are read from the database on every request, never trusted from the token. Plans, features and limits come from `@ns-afia/plan-rules`: do not compare plan names in a module. Admin is a role, not a plan.

## Traps

- `ThrottlerGuard` is global (100 a minute per visitor and route); tighten a route with `@Throttle`. It counts `req.ip`, so `TRUST_PROXY_HOPS` must be the exact number of proxies in front of the API.
- Sessions: a 15 minute access token (`nsafia_session`) and a 30 day refresh token (`nsafia_refresh`) that changes at each use; only its hash is stored in `Session`. The refresh token names its session, so any old copy ends that session; a session never lives past 90 days. The password, the name and the terms time are saved with the email code, never at registration, so a stranger who registers an address first chooses nothing. Codes have 8 digits; 10 wrong codes in an hour or 20 in 24 hours pause codes for that person (counted in memory, per server copy). A registration that is not confirmed ends after 24 hours. A password reset or change and the end of the old sessions are one database transaction (`SessionService.endAllIn`). `auth/session.service.ts` owns all of it. To sign a person out everywhere, raise `User.sessionVersion` through `SessionService.endAll`; a name, plan or role change does not sign anyone out, because role and plan are read from the database on every request.
- Sign-up, code requests and password recovery answer the same for a known and an unknown address, and do their lookup and email after the response (`AccountFlows.later`). Keep it that way, and never put an address, code or token in a log.
- Do not enable `AUTH_V2_ENABLED` until the sign-up hardening task in the build plan (phase 2) is done, tested and approved by the owner.
- `market/intelligence.service.ts` returns `UNAVAILABLE` with a reason instead of a memo when anything is missing. Change `MEMO_PROMPT_VERSION` with the prompt or its checks. The live Gemini call has not been tested.
- `market/shariah.service.ts` runs six tests. Change `SHARIAH_METHODOLOGY` with any test or limit, and keep the homepage example (`screening-example.tsx`) the same.
- PSX is read in one place only: the web server code in `apps/web/src/lib/market/`, once per trading day. Keep the PSX index download in `market/data-engine.service.ts` unused, so PSX gets one request a day.
- Missing Shariah evidence must never produce a pass. Keep that behaviour and its tests.

## Tests

`pnpm --dir apps/api test --runInBand --no-cache`. Tests use mocks, so they do not prove the database or providers work. Add negative tests for access control.
