# API (NestJS)

Modules with real code: `auth`, `market`, `health`. The other folders in `src/modules/` are empty placeholders for planned modules.

## Conventions

- Controller → service → Prisma. Validate every body and query with a DTO class; inline types are not validated at runtime.
- Private endpoints use `JwtAuthGuard`, then `RolesGuard` where a role is needed. Filter private data by its owner.
- A module calls another module's service, not its tables.
- External calls need a timeout and a size limit. On failure return an honest error, never sample data.
- Bound every page size. Rate limit every public or costly endpoint.

## Traps

- `ThrottlerModule` is configured, but only routes that apply `ThrottlerGuard` are limited.
- Any update to a `User` row ends all that user's sessions, because tokens carry `updatedAt`.
- Sign-up has a known account takeover flaw. Fix it before enabling `AUTH_V2_ENABLED`: set the password after the email is verified.
- `market/intelligence.service.ts` calls a retired model and falls back to invented memos. Do not build on it.
- The PSX index download in `market/data-engine.service.ts` must stay unused until PSX gives written permission.
- Missing Shariah evidence must never produce a pass. Keep that behaviour and its tests.

## Tests

`pnpm --dir apps/api test --runInBand --no-cache`. Tests use mocks, so they do not prove the database or providers work. Add negative tests for access control.
