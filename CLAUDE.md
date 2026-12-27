# NS-AFIA

@AGENTS.md

NS-AFIA is a research platform for the Pakistan Stock Exchange (PSX). Its promise: every number has a source, every conclusion can be checked, and it says so when evidence is missing.

**Build one step at a time from [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md).** It holds the current step, scope and "done when". Do only the step you were asked for, then update its status there.

## Rules that settle arguments

1. Code calculates, models explain. No number shown to a user comes from a language model.
2. A failure looks like a failure. Never show canned analysis, sample prices or invented scores as real.
3. No automated buy, sell or hold signals (owner decision D2). Company reports, valuations and ratings stay internal until a lawyer clears them; removing signals may not remove the licence requirement.
4. No PSX figures on public pages until a data licence is signed (D1).
5. English first; keep text and layouts ready for Urdu (D3).
6. A human approves financial and Shariah content before it is published (D4).
7. Label every feature Available, Preview or Planned, and only call it Available if it works.
8. Access is enforced in the API, not only hidden in the web app.

## Ask the owner first

Database writes, migrations or seeds · new dependencies not named in the step · deleting features · commits and pushes · turning on `AUTH_V2_ENABLED` · any paid service.

Never print secrets. Do not edit `README.md` or include it in a commit: the owner keeps personal notes there. The owner has settled the README note and the old API keys, so do not raise them again.

## Where things are

Each area has its own CLAUDE.md, loaded when you work there: [apps/web](apps/web/CLAUDE.md), [apps/api](apps/api/CLAUDE.md), [database](database/CLAUDE.md), [services](services/CLAUDE.md).

Read only the section you need. These files are long:

| Question | Document |
| --- | --- |
| Website design, video, chatbot, costs | [Website blueprint](docs/product/NS_AFIA_PUBLIC_WEBSITE_IMPLEMENTATION_BLUEPRINT.md) |
| Product, modules, data, AI, billing, regulation | [Product architecture v2](docs/NS_AFIA_UPDATED_PRODUCT_ARCHITECTURE.md) |
| What was broken on 2026-12-27, with file and line | [Discovery audit](docs/NS-AFIA_PROJECT_DISCOVERY_AUDIT.md) |
| Long-term feature list | [Master blueprint](docs/product/NS-AFIA_MASTER_PRODUCT_BLUEPRINT.md) |

If they conflict: owner's latest instruction, then BUILD_PLAN, then architecture v2, then the website blueprint, then older documents.

**Historical, do not use as current fact:** `docs/audit/`, `*_v1_*`, and in `docs/development/`: `COMPLETION_REPORT`, `QUICK_STATUS`, `SYSTEM_TEST_REPORT`, `DEVELOPMENT.md`, `LEGACY_README`, `MyTXT.txt`. Also `BACKEND_IMPLEMENTATION` and `FUNCTIONS_BREAKDOWN` in `docs/architecture/`.

## Run and check

- Never expose the local server through a tunnel or network: it is a development server, not hardened for visitors.
- `pnpm dev` starts web on 3100 and API on 8100. It may already be running: check before starting, and never stop a process you did not start without asking.
- Use `localhost` everywhere. Mixing it with `127.0.0.1` breaks the sign-in cookie.
- Checks: `node .claude/skills/validate/scripts/check-code.cjs`. Add `--build` only when no dev server is using the output folder.
