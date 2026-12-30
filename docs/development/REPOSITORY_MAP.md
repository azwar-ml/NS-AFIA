# Repository map

Which folder holds what. Paths are from the repository root. The map stops at folders on purpose: file names change, so read the folder itself for the exact files. Folders in round brackets are Next.js route groups and do not appear in addresses.

## Web app

| Folder or file | Holds |
| --- | --- |
| [apps/web/src/app/(marketing)](../../apps/web/src/app/%28marketing%29) | Public site: homepage, `/product`, research pages, and one catch-all route for the other pages |
| [apps/web/src/app/(auth)](../../apps/web/src/app/%28auth%29) | Sign-in pages |
| [apps/web/src/app/(terminal)](../../apps/web/src/app/%28terminal%29), [(workspace)](../../apps/web/src/app/%28workspace%29) | Signed-in app |
| [apps/web/src/app/(admin)](../../apps/web/src/app/%28admin%29) | Administration |
| [apps/web/src/components/public-site](../../apps/web/src/components/public-site) | Public components, and `content.ts` with the text of the inner pages |
| [apps/web/src/components](../../apps/web/src/components) | All other components, grouped by area |
| [apps/web/src/lib/market](../../apps/web/src/lib/market) | The one place that reads PSX, on the server, once per trading day |
| [apps/web/src/lib/research](../../apps/web/src/lib/research) | Reads the research articles |
| [apps/web/content/research](../../apps/web/content/research) | The research articles and their categories |
| [apps/web/src/lib/api.ts](../../apps/web/src/lib/api.ts), [hooks/useApi.ts](../../apps/web/src/hooks/useApi.ts), [types/api.ts](../../apps/web/src/types/api.ts) | The path of every API request: client, hooks, types |
| [apps/web/src/context/AuthContext.tsx](../../apps/web/src/context/AuthContext.tsx) | Session state in the browser |
| [apps/web/src/middleware.ts](../../apps/web/src/middleware.ts) | Sends signed-out visitors to sign-in. The API makes the real decision |
| [apps/web/src/styles](../../apps/web/src/styles) | Style files. Tokens are at the top of `public-site.css` |
| [apps/web/tests/e2e](../../apps/web/tests/e2e) | Browser tests (Playwright) |
| [apps/web/next.config.js](../../apps/web/next.config.js) | Forwards `/api` to the API |

## API entry points

| Folder or file | Holds |
| --- | --- |
| [apps/api/src/main.ts](../../apps/api/src/main.ts) | Start-up, validation, allowed website address, proxy setting |
| [apps/api/src/app.module.ts](../../apps/api/src/app.module.ts) | Module list, settings files, global request limit |
| [apps/api/tests](../../apps/api/tests) | API tests (Jest, with mocks) |

## API modules and integrations

| Folder | Holds |
| --- | --- |
| [apps/api/src/modules/auth](../../apps/api/src/modules/auth) | Sign-in, email codes, Google sign-in, sessions, guards, account and inquiry routes |
| [apps/api/src/modules/market](../../apps/api/src/modules/market) | Companies, Shariah screening, memos, news, data jobs and their logs |
| [apps/api/src/modules/health](../../apps/api/src/modules/health) | Health routes |
| [apps/api/src/modules/subscriptions](../../apps/api/src/modules/subscriptions) | Plans, limits, the feature guard and entitlements (2026-12-31, waiting for review) |
| [apps/api/src/modules/watchlist](../../apps/api/src/modules/watchlist) and [notes](../../apps/api/src/modules/notes) | Watchlist and private notes, scoped to the signed-in person (2026-12-31, waiting for review) |
| [apps/api/src/modules/admin](../../apps/api/src/modules/admin) | Admin overview, plan and role changes (2026-12-31, waiting for review) |
| [apps/api/src/integrations](../../apps/api/src/integrations) | Database connection (Prisma) and cache |
| Other folders in [apps/api/src/modules](../../apps/api/src/modules) | Empty placeholders for planned modules |

## Shared packages, data and tooling

| Folder or file | Holds |
| --- | --- |
| [packages/plan-rules](../../packages/plan-rules) | The one list of plans, features and limits, used by the pricing page, the dashboards and the API |
| [packages](../../packages) (others) | Empty scaffolds |
| [database/prisma](../../database/prisma) | Schema and migrations |
| [database/seeds](../../database/seeds) | Seeds, and the KMI-30 member list with its date |
| [services](../../services) | Python scaffolds. Nothing runs |
| [scripts](../../scripts) | Start both apps, local admin account, Prisma wrapper, account-flow test |
| [infrastructure/docker](../../infrastructure/docker) | Container files for the API and the web app |
| [docker-compose.yml](../../docker-compose.yml) | Local containers |
| [.github/workflows/verify.yml](../../.github/workflows/verify.yml) | CI checks. It deploys nothing |
| [.claude/skills/validate](../../.claude/skills/validate) | The project's check scripts |
| [docs](../README.md) | Documents. Start with the [build plan](../BUILD_PLAN.md) |

## Where a feature runs

- **Sign-in:** `AuthContext.tsx` → `modules/auth` → `database/prisma/schema.prisma`. See [authentication](../architecture/AUTHENTICATION_ARCHITECTURE.md).
- **Public stock table:** `lib/market` on the web server → the PSX KSE-100 page, once per trading day. It does not use the API or the database.
- **Research:** `content/research` → `lib/research` → the pages under `(marketing)/research`.
- **Plans and limits:** `packages/plan-rules` → pricing page, dashboards, and the API's `modules/subscriptions`.
- **Companies, screening, memos, news:** page → `hooks/useApi.ts` → `lib/api.ts` → `modules/market`.
