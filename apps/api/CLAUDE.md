# API (NestJS)

Modules with real code: `auth`, `market`, `health`. The other folders in `src/modules/` are empty placeholders for planned modules.

## Conventions

- Controller → service → Prisma. Validate every body and query with a DTO class; inline types are not validated at runtime.
- Private endpoints use `JwtAuthGuard`, then `RolesGuard` where a role is needed. Filter private data by its owner.
- A module calls another module's service, not its tables.
- External calls need a timeout and a size limit. On failure return an honest error, never sample data.
- Bound every page size. Rate limit every public or costly endpoint.

## Traps

- `ThrottlerGuard` is global (100 a minute per visitor and route); tighten a route with `@Throttle`. It counts `req.ip`, so `TRUST_PROXY_HOPS` must be the exact number of proxies in front of the API.
- Any update to a `User` row ends all that user's sessions, because tokens carry `updatedAt`.
- Sign-up has a known account takeover flaw. Fix it before enabling `AUTH_V2_ENABLED`: set the password after the email is verified.
- `market/intelligence.service.ts` returns `UNAVAILABLE` with a reason instead of a memo when anything is missing. Change `MEMO_PROMPT_VERSION` with the prompt or its checks. The live Gemini call has not been tested.
- `market/shariah.service.ts` runs six tests. Change `SHARIAH_METHODOLOGY` with any test or limit, and keep the homepage example (`screening-example.tsx`) the same.
- `market/mock-psx-api.service.ts` holds invented prices and wrong company data. No module uses it; do not start.
- The PSX index download in `market/data-engine.service.ts` must stay unused until PSX gives written permission.
- Missing Shariah evidence must never produce a pass. Keep that behaviour and its tests.

## Tests

`pnpm --dir apps/api test --runInBand --no-cache`. Tests use mocks, so they do not prove the database or providers work. Add negative tests for access control.
