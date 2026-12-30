# API (NestJS)

Modules with real code: `auth`, `market`, `health`, and, built on 2026-12-31 and waiting for the owner's review, `subscriptions` (plans, limits and the feature guard), `watchlist`, `notes` and `admin`. The other folders in `src/modules/` are empty placeholders for planned modules.

## Conventions

- Controller → service → Prisma. Validate every body and query with a DTO class; inline types are not validated at runtime.
- Private endpoints use `JwtAuthGuard`, then `RolesGuard` where a role is needed. Filter private data by its owner.
- A module calls another module's service, not its tables.
- External calls need a timeout and a size limit. On failure return an honest error, never sample data.
- Bound every page size. Rate limit every public or costly endpoint.
- The API decides access. Role and plan are read from the database on every request, never trusted from the token. Plans, features and limits come from `@ns-afia/plan-rules`: do not compare plan names in a module. Admin is a role, not a plan.

## Traps

- `ThrottlerGuard` is global (100 a minute per visitor and route); tighten a route with `@Throttle`. It counts `req.ip`, so `TRUST_PROXY_HOPS` must be the exact number of proxies in front of the API.
- Any update to a `User` row ends all that user's sessions, because tokens carry `updatedAt`.
- Do not enable `AUTH_V2_ENABLED` until the sign-up hardening task in the build plan (phase 2) is done, tested and approved by the owner.
- `market/intelligence.service.ts` returns `UNAVAILABLE` with a reason instead of a memo when anything is missing. Change `MEMO_PROMPT_VERSION` with the prompt or its checks. The live Gemini call has not been tested.
- `market/shariah.service.ts` runs six tests. Change `SHARIAH_METHODOLOGY` with any test or limit, and keep the homepage example (`screening-example.tsx`) the same.
- PSX is read in one place only: the web server code in `apps/web/src/lib/market/`, once per trading day. Keep the PSX index download in `market/data-engine.service.ts` unused, so PSX gets one request a day.
- Missing Shariah evidence must never produce a pass. Keep that behaviour and its tests.

## Tests

`pnpm --dir apps/api test --runInBand --no-cache`. Tests use mocks, so they do not prove the database or providers work. Add negative tests for access control.
