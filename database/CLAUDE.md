# Database (PostgreSQL, Prisma)

Schema: `prisma/schema.prisma`. Migrations: `prisma/migrations/`. The sibling `migrations/` folder is reserved.

- Show the owner a migration and get approval before running it. Test it on a disposable database first.
- Confirm which database `DATABASE_URL` points to before any command, without printing it.
- Never run the seeds on the existing database. `seeds/seed-with-data.ts` deletes and replaces data.
- As of 2026-12-27 the local database had only the baseline migration, so `AuthProfile`, `VerificationChallenge` and `ContactInquiry` did not exist there.
- All 300 local prices are synthetic, and `Price` has no source column. Never present them as market data.
- pgvector is not available locally or in the Compose image. Keyword search works without it.
- New tables: use decimals for money; store source, unit, currency and period with financial values; include the owner on private data.
