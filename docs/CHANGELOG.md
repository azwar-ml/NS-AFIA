# Changelog

Newest first. Status and next steps are in the [build plan](BUILD_PLAN.md).

## Unreleased: branch `update/night-1`, 2026-12-31, waiting for the owner's review

- Sign-in pages redesigned.
- Research section: 37 articles in six categories, published as "NS-AFIA Research", with a methodology page.
- The top 15 KSE-100 table shows PSX numbers read once per trading day. The invented chart and sample prices are removed.
- Dashboards: one app shell in the site colours, Free, paid and admin homes, three preview pages, and one shared list of plans and limits in `packages/plan-rules`.
- Documents: one build plan and a [document index](README.md). Old documents were removed and stay in the git history.
- Structure: removed the empty packages, the Python `services` scaffold, the empty infrastructure, test and migration folders, the placeholder files and Turbo.

## 2026-12-30

- Update phase 1: new homepage with the hero video, top 15 table, pricing, questions.
- Update phase 0: safe to deploy. Dependencies updated, one address for site and API, correct KMI-30 list, honest "memo unavailable" state, six Shariah tests, API limits.

## 2026-12-27

- Web app upgraded to Next.js 16, with browser tests.
- Site frame and homepage redesign: header, footer, type and spacing tokens, status labels.

## 2026-12-02

- Phase 02A: the NS-AFIA marketing website, original branded visuals, verified account flows, onboarding and restricted inquiry review.
- Phase 01C: frozen pnpm installs, CI, coordinated startup and clearer admin and session behaviour.
- Phase 01B: contained synthetic quote writes, corrected Shariah evidence handling, and stabilized startup, authentication and web contracts. Added a verified Prisma baseline, local administrator tooling and controlled financial and HTTP tests.
- Moved the Next.js and NestJS applications into `apps/` and the Prisma schema and seed scripts into `database/`. Added workspace, service, shared package and infrastructure folders.
