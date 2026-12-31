# Database (PostgreSQL, Prisma)

Schema: `prisma/schema.prisma`. Migrations: `prisma/migrations/`. The sibling `migrations/` folder is reserved.

- Show the owner a migration and get approval before running it. Test it on a disposable database first.
- Confirm which database `DATABASE_URL` points to before any command, without printing it.
- Never run the seeds on the existing database. `seeds/seed-with-data.ts` deletes and replaces data.
- As of 2026-12-27 the local database had only the baseline migration, so `AuthProfile`, `VerificationChallenge` and `ContactInquiry` did not exist there.
- `20261230000000_six_test_screening_and_memo_evidence` is additive and was tested on a disposable server on 2026-12-30. The API needs it: without it, company lists and memos return 500.
- `20261231000000_watchlist_and_notes` adds two tables and changes no existing one. It was written on 2026-12-31 and is not applied: the owner approves and runs it.
- `20261231120000_sessions_and_admin_changes` adds `User.sessionVersion` and the tables `Session` and `AdminChange`. Sign-in needs it. Written on 2026-12-31 and applied only to the local test database `ns_afia_test`: the owner approves and runs it elsewhere.
- `scripts/test-db.cjs` and `seeds/test-people.cjs` work only on a local database whose name starts with `ns_afia_test`, and refuse every other one.
- KMI-30 members live in `seeds/kmi30.ts` with their date. Do not repeat the list anywhere else.
- All 300 local prices are synthetic, and `Price` has no source column. Never present them as market data.
- pgvector is not available locally or in the Compose image. Keyword search works without it.
- New tables: use decimals for money; store source, unit, currency and period with financial values; include the owner on private data.
