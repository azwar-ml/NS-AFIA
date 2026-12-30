# Known issues

- **F01** — Existing Price rows have no authoritative per-row provenance. A read-only scan found no exact legacy fixture matches. Historical sync stays off by default. External data rights, source verification, corrections and provenance migration remain open.
- **F02** — Existing complete-ratio assessments can still rely on unverified fundamental data. Validate the methodology and origin before using the results for investment decisions.
- **F03** — Existing applications own local ports 3000 and 8000. Use the documented custom ports or coordinate an owner-approved change. Separate Next output directories when developing and building concurrently.
- **F04/F05** — Authenticated browser flows on the existing database await approved local administrator recovery. The local migration baseline was marked after backup. Authenticated browser coverage remains pending.
- **F06** — The legacy hero video URL returns 404. Current source has no requesting component. Capture the original browser initiator if it recurs.
- **F08** — Node 24 emits DEP0190 from Nest CLI and DEP0060 from concurrently’s subprocess tool. Browserslist data is outdated. Dependency updates await an explicitly reviewed change.
- **Financial features** — DCF and the macro risk chart are illustrations. Verified macro feed is unavailable. Memos show an unavailable state when evidence, configuration or a valid AI answer is missing; the live Gemini call is untested. Redis and external providers were not exercised. The PostgreSQL fixtures and HTTP tests are not evidence of commercial product readiness.

- **Dependencies** — `@nestjs/core` 10 has one moderate advisory, GHSA-36xv-jgw5-4q75, fixed only in Nest 11. Overrides in `pnpm-workspace.yaml` patch the other packages Nest 10 brings in.
- **KMI-30 list** — Sector names in `database/seeds/kmi30.ts` were filled in by hand, weights are equal placeholders, and rank is alphabetical.

- **02A** — Existing database activation requires approval and backup. Google and production email need configured credentials and a controlled live test. Legal pages are drafts. Hosted rollout and all authenticated browser journeys remain unverified.
