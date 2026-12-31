# Go live: step by step

This page explains how to put NS-AFIA online. It uses five services:

| Service | What it does for NS-AFIA |
| --- | --- |
| Neon | The PostgreSQL database |
| Railway | Runs the API (`apps/api`) |
| Vercel | Runs the website (`apps/web`) |
| Resend | Sends the emails with sign-in codes |
| Google | "Continue with Google" sign-in |

Rules for this page:

- This page has **no values**. It only gives the names of the settings. Real values go into the services, never into this repository.
- Never paste a secret into a chat, an email, a screenshot or a file in this repository.
- Button names on these services can change. If a name is different, look for the nearest one.
- Written on 2026-12-31. Nobody has done these steps for NS-AFIA yet. See [Not checked yet](#not-checked-yet).

## Words used here

- **Site address**: the address visitors type, with `https://` and with no `/` at the end.
- **API address**: the address Railway gives to the API. Visitors never see it. The website forwards `/api` to it.
- **Variable**: a named setting of a service, also called an environment variable.
- **Secret**: a variable that must stay private, like a password.

## The order

Do the steps in this order. Each step needs something from the step before.

1. [Neon](#step-1-neon-the-database): make the database. You get the database address.
2. [Railway](#step-2-railway-the-api): start the API. You get the API address.
3. [Vercel](#step-3-vercel-the-website): connect the website to the API.
4. [First check](#step-4-first-check): run the smoke script for the public pages.
5. [Resend](#step-5-resend-email): prepare email.
6. [Google](#step-6-google-sign-in): prepare Google sign-in.
7. [Accounts](#step-7-accounts-the-owner-decides): the owner decides when sign-up opens.
8. [First super admin](#step-8-the-first-super-admin).
9. [Search engines](#step-9-search-engines): allow them last.

Steps 5 to 8 can wait. The public website works without them.

## Step 1: Neon (the database)

1. Sign in to the Neon Console.
2. Click **New Project**. Give it a name. Choose the region nearest to your Railway region. Click **Create**.
3. Open the project. Click **Connect**.
4. In the window, switch **Connection pooling** off. This gives the direct address. The release step for migrations needs the direct address.
5. Copy the connection string. This is the value for `DATABASE_URL`. It contains a password, so it is a secret.
6. Do not create tables by hand. The release step in Railway creates them.
7. Do not run the seed script (`prisma:seed`) on this database. The seed is practice data for a developer machine.

If the first request after a quiet time fails, read Neon's guide for Prisma about connection timeouts.

## Step 2: Railway (the API)

### 2.1 Create the service

1. Sign in to Railway. Click **New Project**, then **Deploy from GitHub repo**. Choose the NS-AFIA repository.
2. Railway makes one service. Open it.
3. Open **Settings**. Leave the root directory empty. The build needs the whole repository.
4. Choose the branch that Railway deploys. Use the branch the owner releases from.

### 2.2 Tell Railway how to build

The API is built from the file `infrastructure/docker/api.Dockerfile`.

1. Open the **Variables** tab.
2. Add the variable `RAILWAY_DOCKERFILE_PATH`. Its value is the path of that file in the repository.

### 2.3 Add the variables

Still in **Variables**, add every variable marked "Required" in the [Railway table](#variables-on-railway-the-api). Add the secrets with care: copy, paste, do not type them into any other place.

You do not have the site address yet if the website has no final domain. Then use the address Vercel shows for the project now, and change `WEB_URL` later.

### 2.4 The release step for migrations

A migration changes the tables in the database. NS-AFIA runs migrations as a separate step, before a new version starts. Starting the API never runs a migration.

1. Open **Settings**, then the **Deploy** part.
2. Find **Pre-deploy Command**. Enter: `npm run release:migrate`
3. Leave the start command empty. The Dockerfile already has it.

What happens on each deploy: Railway builds the image, runs the pre-deploy command, and only then starts the new version. If the command fails, the new version does not start and the old one keeps running.

### 2.5 The health check

1. In **Settings**, find **Healthcheck Path**. Enter: `/health/live`
2. Use `/health/live` here, not `/health/ready`. The live check does not touch the database, so it never wakes a sleeping database.

The API has two checks:

| Address on the API | Meaning | Answers |
| --- | --- | --- |
| `/health/live` | The API process runs. It does not touch the database. | 200 |
| `/health/ready` | The API can reach the database. | 200, or 503 when it cannot |

### 2.6 Make the API address

1. In **Settings**, find **Networking**, then **Public Networking**. Click **Generate Domain**.
2. Railway gives the API a `PORT` number by itself, and the API listens on it. If the window asks for a port, open the deploy log and find the line `NS-AFIA API listening on port`. Type that number.
3. Copy the domain with `https://` in front. This is the API address.
4. Test it: open the API address followed by `/health/ready` in a browser. You must see `READY`.

### 2.7 A clean stop

When Railway replaces a version, it sends a stop signal to the old one. The API then finishes the open requests and closes the database connections. Railway gives no time for this unless you ask. Add the variable `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` with a small number of seconds.

## Step 3: Vercel (the website)

The website is already a Vercel project. If you make a new one: **Add New**, **Project**, choose the repository, and set **Root Directory** to `apps/web`.

1. Open the project. Open **Settings**, then **Environment Variables**.
2. Add the variables from the [Vercel table](#variables-on-vercel-the-website). Choose the **Production** environment for each.
3. `API_ORIGIN` is the API address from step 2.6.
4. Do **not** add `NEXT_PUBLIC_SITE_URL` yet. See [step 9](#step-9-search-engines).
5. Open **Deployments**. On the newest one, open the menu and click **Redeploy**. The website reads `API_ORIGIN` only when it is built, so a new build is needed after every change of it.
6. Go back to Railway. Check that `WEB_URL` is exactly the site address: `https://`, the domain, no `/` at the end. If you changed it, Railway deploys again by itself.
7. If you add your own domain later (**Settings**, **Domains**), change `WEB_URL` and `GOOGLE_REDIRECT_URI` on Railway to the new site address on the same day.

## Step 4: First check

Run the smoke script from the repository folder. It needs Node 22 and nothing else.

```
node scripts/smoke.mjs <site address> --public-only
```

It prints one line for each check: `PASS`, `FAIL` or `SKIP`. With `--public-only` it creates no account. You should see:

| Check | Expected now |
| --- | --- |
| Homepage, Hero video, Research list, Research article | PASS |
| Stock table | PASS. The line says if prices are shown, or if the page says "Prices are not available right now". |
| API live, API ready | PASS. A FAIL means the website cannot reach the API: check `API_ORIGIN` and redeploy the website. |
| Admin, no session | PASS (the API refuses a visitor) |
| Sign-up and the checks after it | SKIP |

The script ends with code 1 if any check fails. See [The smoke script](#the-smoke-script) for the full run.

Also open the site in a browser and open the browser console. The website sends a Content-Security-Policy in report-only mode. It blocks nothing. If the console shows a policy violation on any page, tell the developer. The policy becomes strict only after every page is clean.

## Step 5: Resend (email)

The API sends sign-in codes by email through Resend.

1. Sign in to Resend. Open **Domains**. Click **Add Domain**. Enter the domain you send from.
2. Resend shows DNS records. Add them at the company where the domain is registered. Wait until Resend shows the domain as verified.
3. Open **API Keys**. Click **Create API Key**. Choose **Sending access** only, and limit it to that domain.
4. Copy the key now. Resend shows it once. It is the value of `AUTH_MAIL_API_KEY` on Railway.
5. On Railway add `AUTH_MAIL_MODE`, `AUTH_MAIL_API_KEY` and `AUTH_MAIL_FROM`. See the table for what each one must be.

## Step 6: Google (sign-in)

1. Open the Google Cloud Console. Create a project or choose one.
2. Open **APIs & Services**, then **OAuth consent screen**. Fill in the app name, the support email and the site domain. NS-AFIA asks only for the basic scopes: `openid`, `email`, `profile`.
3. Open **Credentials**. Click **Create Credentials**, then **OAuth client ID**. Choose **Web application**.
4. Under **Authorized redirect URIs** add one address: the site address followed by `/api/auth/google/callback`.
5. Click **Create**. Copy the client ID and the client secret.
6. On Railway add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI`. The redirect address must be the same text as in point 4, letter for letter.
7. When testing is done, publish the app on the consent screen. Before that, only the test users you list can sign in.

Google sign-in works only when accounts are switched on (step 7) and all three Google variables and `WEB_URL` are set.

## Step 7: Accounts (the owner decides)

`AUTH_V2_ENABLED` switches on sign-up, email codes, Google sign-in and the contact form storage.

- **It stays off until the owner decides.** Do not set it to `true` as part of these steps.
- While it is off, the public website works. Sign-up answers "not configured". This is correct.
- When the owner switches it on, these must already be set on Railway: `AUTH_CHALLENGE_SECRET`, `AUTH_MAIL_MODE`, `AUTH_MAIL_API_KEY`, `AUTH_MAIL_FROM`.
- After switching it on, run the full smoke check once and do the hand test in [The smoke script](#the-smoke-script).

## Step 8: The first super admin

A super admin can change the role and the plan of other people. A super admin can only be made by another super admin. So the first one needs a special step.

**There is no production tool for this yet.** `scripts/dev-admin.ps1` and `scripts/dev-admin.cjs` work only on a developer machine with a local practice database. They refuse every other database, and they create the role ADMIN, not SUPERADMIN. Do not change them to point at the live database.

What is missing: a one-time release command that promotes one named account, refuses when a super admin already exists, and writes the change into the admin change log.

Until that command exists, the careful way is:

1. The owner signs up on the live site like any visitor, with the owner's own email, and confirms the email code. This way the password is stored by the application and the email is proven.
2. The owner opens the Neon Console, the project, the production branch, and the **SQL Editor**.
3. Before changing anything, make a backup branch (see [Going back](#going-back)).
4. First read: run a `SELECT` on the `"User"` table for that one email. Check that exactly one row comes back and that it is the right account.
5. Then run one `UPDATE` on the `"User"` table that sets `"role"` to `SUPERADMIN` for that one email. Neon must report exactly one changed row. If it reports any other number, stop and restore the backup branch.
6. Sign out and sign in again on the site. Open the admin pages.
7. Write down the date, the account and the reason in the owner's records. This manual change is not written into the admin change log.
8. From now on, change every other role inside the application (admin pages). Never again in the database.

Only the owner does this step. Nobody else gets the database password for it.

## Step 9: Search engines

While `NEXT_PUBLIC_SITE_URL` is empty, the website tells every search engine to stay away (`robots.txt` blocks all pages), and there is no sitemap.

1. Finish all checks first.
2. On Vercel add `NEXT_PUBLIC_SITE_URL` with the site address.
3. Redeploy the website. The value is read when the website is built.
4. Open the site address followed by `/robots.txt`. It must now allow the public pages and name the sitemap.

To hide the site again, delete the variable and redeploy.

## The smoke script

```
node scripts/smoke.mjs <site address> [--outbox <folder>] [--public-only]
```

| Way to run | When | What it does |
| --- | --- | --- |
| With `--public-only` | Any time, also on a schedule | Public pages and API health only. Creates nothing. |
| With no option | Once after accounts are switched on | Also signs up one test account named `smoke+<random>@example.com`. |
| With `--outbox <folder>` | Only on a developer machine | Also reads the sign-in code from the local email folder and checks session, reload, sign-out and the admin pages. |

Things to know:

- A full run leaves one unconfirmed test account in the database and asks Resend to send one email to an address that does not exist. Do not run the full check often.
- On the live site the script cannot read a real mailbox. So "Code sign-in" and the checks after it are `SKIP` there. That is normal.
- `--outbox` works only where `AUTH_MAIL_MODE` is `outbox`. The API allows that mode only on a developer machine.
- The script never prints a code, a cookie or a password.

Hand test on the live site, after accounts are switched on:

1. Sign up with a real mailbox you own. The code email arrives.
2. Enter the code. You are signed in.
3. Reload the page. You are still signed in.
4. Sign out. Open the dashboard address again. The site asks you to sign in.
5. While signed in as a normal user, open `/admin`. The site must refuse.

## Variables on Railway (the API)

"Secret: yes" means: mark it as secret, never show it, never commit it.

| Variable | Required | Secret | What it is for |
| --- | --- | --- | --- |
| `NODE_ENV` | Required | no | Must be the word `production`. Then the API listens for Railway, uses the host's `PORT`, sends secure cookies and adds the HTTPS header. |
| `DATABASE_URL` | Required | **yes** | The direct Neon connection string from step 1. Used by the API and by the release step. |
| `JWT_SECRET` | Required | **yes** | Signs the sign-in sessions. At least 32 random characters. Use a new one for every environment. Changing it signs everybody out. |
| `WEB_URL` | Required | no | The site address, exactly. The API accepts changes only from this address. |
| `TRUST_PROXY_HOPS` | Required | no | The number of proxies between a visitor and the API. It decides which address the request limits count. With the Vercel forward and the Railway edge the expected number is two. The developer confirms it on the live service. |
| `RAILWAY_DOCKERFILE_PATH` | Required | no | Tells Railway which Dockerfile builds the API (step 2.2). Read by Railway, not by the API. |
| `PORT` | Do not add | no | Railway sets it. The API listens on it. |
| `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` | Optional | no | Seconds Railway waits for a clean stop (step 2.7). Read by Railway. |
| `API_PORT` | Optional | no | Used only when the host gives no `PORT`. Not needed on Railway. |
| `API_HOST` | Optional | no | The network address the API listens on. Leave empty. |
| `AUTH_V2_ENABLED` | Optional | no | The word `true` switches on sign-up, email codes, Google sign-in and contact form storage. **Off until the owner decides.** |
| `AUTH_CHALLENGE_SECRET` | Required when accounts are on | **yes** | Protects the email codes. At least 32 random characters. Different from `JWT_SECRET`. |
| `AUTH_MAIL_MODE` | Required when accounts are on | no | Must be the word `resend` on the live API. |
| `AUTH_MAIL_API_KEY` | Required when accounts are on | **yes** | The Resend API key from step 5. |
| `AUTH_MAIL_FROM` | Required when accounts are on | no | The sender shown on the emails. An address on the domain verified in Resend. |
| `AUTH_MAIL_OUTBOX` | Do not add | no | A local folder for test emails. For a developer machine only. |
| `GOOGLE_CLIENT_ID` | Optional | no | From step 6. Needed for Google sign-in. |
| `GOOGLE_CLIENT_SECRET` | Optional | **yes** | From step 6. Needed for Google sign-in. |
| `GOOGLE_REDIRECT_URI` | Optional | no | The site address followed by `/api/auth/google/callback`. The same text as in Google. |
| `REDIS_URL` | Optional | **yes** | Address of a Redis cache. Without it the API keeps its cache in memory. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Optional | password: **yes** | Extra Redis settings. Read only when `REDIS_URL` is set. |
| `GEMINI_API_KEY` | Optional | **yes** | Key for the AI memo provider. Without it memos answer "unavailable". Memos stay internal until they are approved. |
| `GEMINI_MODEL` | Optional | no | Name of the AI model. Empty means the default in the code. |
| `NEWS_API_KEY` | Optional | **yes** | Key for the news provider. Without it the news request answers "not configured". |
| `PSXDATA_API_URL` | Optional | no | Address of a licensed history provider. |
| `ENABLE_VERIFIED_HISTORICAL_INGESTION` | Optional | no | Keep it at `false` until a licensed, verified history provider is set up. |
| `NS_AFIA_IGNORE_ENV_FILES`, `NS_AFIA_DISABLE_EXTERNAL_PROVIDERS` | Do not add | no | For automated tests only. They switch email and Google off. |
| `ACCESS_TOKEN_SECONDS_FOR_TESTS` | Do not add | no | Shortens the 15 minute sign-in token in a local test run. The API ignores it when `NODE_ENV` is `production`. |

## Variables on Vercel (the website)

| Variable | Required | Secret | What it is for |
| --- | --- | --- | --- |
| `API_ORIGIN` | Required | no | The API address. The website forwards `/api` to it. Read when the website is built: redeploy after a change. Without it the public pages still work, but nothing under `/api` does. |
| `NEXT_PUBLIC_SITE_URL` | Add last | no | The site address. Used for the sitemap, page links for search engines, and `robots.txt`. **While it is empty, search engines are blocked.** Read at build time. |
| `NEXT_PUBLIC_API_URL` | Optional | no | Where the browser sends API calls. Leave it empty, or set it to `/api`. Any other value breaks the sign-in cookie. |
| `NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL` | Optional | no | Address of the walkthrough video. While it is empty the homepage hides that section. |
| `PSX_KSE100_URL` | Do not add | no | Points the price reader at a test copy. For tests only. On the live site the reader must use PSX itself. |
| `NEXT_DIST_DIR` | Do not add | no | Build folder for a developer machine. |
| `VERCEL_ENV` | Do not add | no | Vercel sets it. The preview pages read it. |

Every name that starts with `NEXT_PUBLIC_` is visible to visitors. Never put a secret in such a variable.

## Names in `.env.example` that the live services do not need

| Name | Why not |
| --- | --- |
| `POSTGRES_PASSWORD`, `COMPOSE_DATABASE_URL`, `COMPOSE_REDIS_URL`, `WEB_PORT` | Only for Docker Compose on a developer machine. |
| `API_URL`, `JWT_EXPIRATION`, `PSX_API_URL`, `IMF_API_URL`, `LOG_LEVEL`, `ENABLE_SCRAPER`, `ENABLE_ML_TRAINING`, `ENABLE_GEMINI_MEMOS`, `ENABLE_SHARIAH_AUDIT`, `RABBITMQ_URL` | No code in `apps/api/src` or `apps/web` reads them today. Setting them changes nothing. |

## Releasing a new version

1. The owner merges the change into the release branch.
2. If the change has a migration: first make a backup branch in Neon (see below).
3. Railway builds the API, runs `npm run release:migrate`, then starts the new version. Watch the deploy log until it says the deploy is active.
4. Vercel builds the website from the same branch.
5. Run `node scripts/smoke.mjs <site address> --public-only`.
6. If a check fails, go back (next section).

A developer can also run the release step from a computer: `corepack pnpm --dir apps/api run release:migrate`, with `DATABASE_URL` set for that one command. Do this only when the owner asks, because it changes the live database.

## Going back

### The website (Vercel)

1. Open the project, then **Deployments**.
2. Find the last deployment that worked. Open its menu. Click **Instant Rollback** (or **Promote to Production**).
3. Run the smoke script again.

### The API (Railway)

1. Open the service, then **Deployments**.
2. Find the last deployment that worked. Open its menu. Click **Rollback** (or **Redeploy**).
3. Run the smoke script again.

A rollback changes the code only. It does not change the database. If the old version cannot work with the new tables, restore the database too.

### The database (Neon)

Before every release that has a migration, make a backup:

1. Open the Neon project, then **Branches**.
2. Create a new branch from the production branch. Put the date in its name. This branch is a copy of the data at this moment.

To go back to an earlier time:

1. Select the production branch. Open **Backup & Restore**. Choose **Restore from history**.
2. Choose a time just before the release. Click **Next**, read the summary, then click **Restore**.
3. Neon keeps the state from before the restore as a backup branch.
4. Roll the API back to the version that matches that time.

Know this before you restore:

- Everything written after the chosen time is lost: new accounts, notes, watchlists.
- How far back you can go depends on the Neon plan.

### When the release step fails

If `npm run release:migrate` fails, Railway does not start the new version. The old version keeps running. Do not try again and again. Do not edit the migration table by hand. Copy the error text **without** any address or password and give it to the developer.

## Not checked yet

- Nobody has run these steps for NS-AFIA. The first run should be done with the developer present.
- The API image was not built on the developer machine, because Docker is not installed there. Railway's first build is the first real test of `infrastructure/docker/api.Dockerfile` and of `npm run release:migrate` inside the image.
- The number for `TRUST_PROXY_HOPS` on Railway behind Vercel is the expected one, not a measured one.
- The stop signal handling was tested with mocks, not on Railway.
