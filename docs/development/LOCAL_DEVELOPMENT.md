# Local development

Use Node.js 22 or later and the pnpm version in the root [package manifest](../../package.json). Run `pnpm install --frozen-lockfile` from the root. Existing per-app npm installs can also run the root scripts.

## Environment and ports

| Setting | Where it applies | Local default |
| --- | --- | --- |
| `API_PORT` | API process and Compose host port | 8000 |
| `PORT` | Next.js process environment before launch | 3000 |
| `WEB_PORT` | PowerShell launcher and Compose host port | 3000 |
| `WEB_URL` | API CORS origin | `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | Address the browser calls, fixed when the web app is built | `/api` |
| `API_ORIGIN` | Where Next.js forwards `/api`, no trailing slash, fixed when the web app is built | `http://localhost:8000` |
| `TRUST_PROXY_HOPS` | Exact number of proxies in front of the API, used by the rate limits | 0 when unset; the launcher sets 1 |
| `GEMINI_MODEL` | Memo model | Default in `intelligence.service.ts` when empty |
| `DATABASE_URL` | Prisma and Nest API | Local database connection required |
| `JWT_SECRET` | API authentication | Set a private local value |
| `REDIS_URL` | Optional API cache | In-memory cache when absent |

Nest loads the root `.env` first and falls back to `apps/api/.env`. Process environment values take precedence. For standalone Next.js runs, set `NEXT_PUBLIC_API_URL` and `API_ORIGIN` in `apps/web/.env` or export them before launching or building. In Git Bash, also export `MSYS2_ENV_CONV_EXCL=NEXT_PUBLIC_API_URL`, or it turns `/api` into a Windows path. Pass the Next.js listener port in the process environment because the CLI chooses the port before loading app dotenv files.

Use the [launcher](../../scripts/start-dev.ps1) for paired runs on Windows. Its explicit port arguments override process defaults. It sets the API port, Next.js port, `/api` forward, proxy count and CORS origin for the child processes. It restores the calling shell environment when the command returns.

## Database setup

1. Start an isolated PostgreSQL server and set the root `DATABASE_URL`. Check the database target before a schema or seed operation.
2. Run `npm run prisma:generate` from the root to generate the Prisma client.
3. For a new disposable database, run `npm run prisma:migrate -- --name init` to create the initial schema. Review generated migration files before committing.
4. Run `npm run prisma:seed` only when sample records are needed. It replaces the KMI-30 member list and corrects company names, and adds no prices. `database/seeds/seed-with-data.ts` writes synthetic data to a separate `ns_afia_fixtures` database only, and deletes what is there first.

Prisma 5 writes its migration history beside the schema in `database/prisma/migrations`. The sibling `database/migrations` directory is reserved for database-wide SQL and tooling.

## Docker Compose

Set `POSTGRES_PASSWORD`, `COMPOSE_DATABASE_URL` with host `db`, and `JWT_SECRET` in the root environment. Redis is optional and can be enabled with `COMPOSE_REDIS_URL` pointing to the `redis` service. Default host ports match local development. For custom host ports, set `API_PORT` and `WEB_PORT` and update any explicit `WEB_URL` to match before building. The web container forwards `/api` to the API container.

Compose requires Docker, registry access, and an initialized database schema. Set NEXT_DIST_DIR to an ignored directory under build/ to isolate Next outputs when another web process is running. Use the same value to build and serve.

## Validation

The [README command table](../../README.md#commands-and-local-routes) lists app-specific build, type-check, lint, and test commands. Run every check at once with `node .claude/skills/validate/scripts/check-code.cjs`. Use `uv lock --offline --check --project services/intelligence` to validate the Python scaffold lockfile. Old reports and audits are in the [archive](../archive/README.md).

## Existing databases and admin access

The checked-in baseline matches the observed local schema. After an approved backup, target check, and zero-drift comparison, mark it applied on the existing database using `pnpm exec prisma migrate resolve --applied 20261202000000_baseline --schema ../../database/prisma/schema.prisma` from `apps/api` with the verified DATABASE_URL exported. This writes migration history. Require owner approval before executing it. Never deploy the empty-schema baseline over existing tables. The existing Phase 01C local database has already been backed up and marked.

Use `.\scripts\dev-admin.ps1 -Action reset -Email <exact-local-admin-email>` from the root after approval. The password is entered locally at the prompt. The default seed now seeds reference companies only. The replacing fixture seed targets a separate local `ns_afia_fixtures` database.

On Windows, use `pnpm dev` for web 3100 and API 8100. The launcher sets a matching CORS origin and `/api` forward. Use `corepack pnpm dev` if the pnpm shim is unavailable. CI uses synthetic values and a frozen install. For a disposable app run, set `NS_AFIA_IGNORE_ENV_FILES=true` to skip Nest dotenv and block external providers. Inject separate staging/production secrets and origins outside Git.

## Accounts, email and Google

Use the [isolated email outbox](EMAIL_PROVIDER_SETUP.md) and [Google setup](GOOGLE_OAUTH_SETUP.md) for development. AUTH_V2_ENABLED stays off until the owner approves the accounts migration and the phase 2 tasks in the [build plan](../BUILD_PLAN.md) are done. Public pages work without the API and without provider keys.

## Public stock table

The web server reads the PSX KSE-100 page once per trading day and saves the result; the code is in `apps/web/src/lib/market/`. It needs no key and no storage account. Tests use made-up companies and numbers: never commit a real price.
