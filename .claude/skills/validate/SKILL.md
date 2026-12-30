---
name: validate
description: Validate the NS-AFIA / KMI-30 project's information and code, then report what is right, wrong or unproven. Use whenever the user says "validate", "validate info", "I wanna validate", "validate all", "validate everything", "verify the data", "check if this is correct" or "is everything OK", even with typos or casual wording. Covers stored prices, index weights, fundamentals, Shariah screening, a specific figure, claim or file, and the code checks (types, lint, schema, tests).
---

# Validate

Establish whether information is correct, using evidence, and report it plainly. Validation only looks: fixing, seeding, syncing and migrating change what is being judged, so offer those afterwards.

## Pick the scope

| Request | Do |
| --- | --- |
| "validate", "validate info", "validate all" or no clear target | Data and code |
| Data, prices, stocks, Shariah, fundamentals | Data |
| Code, build, tests, "before I commit" | Code |
| A specific number, claim, document or file | That item |

Do not ask which scope is meant; choose the closest and state it in the report.

## Data and code

Run from the repository root. For both scopes, start both commands in the same turn:

```
node .claude/skills/validate/scripts/check-data.cjs
node .claude/skills/validate/scripts/check-code.cjs
```

- `check-data.cjs` runs read-only queries and accepts loopback databases only. Exit 0: no errors. Exit 1: invalid data. Exit 2: could not check (for example, PostgreSQL is stopped). Exit 2 is "not checked", never a pass. Do not work around the loopback guard.
- `check-code.cjs` runs independent checks in parallel. Add `--build` when the user asks for a build or a release check. Builds overwrite `apps/api/dist` and `apps/web/.next`, so first confirm no dev server is using them.

If something fails, read the relevant source or rows to find the cause before reporting. Do not weaken a rule to make it pass.

## A specific item

1. Split it into checkable claims: value, unit, currency, period, date, source.
2. Trace each to primary evidence: the code or database for project facts, the PSX or company filing for market facts. A second copy of the same claim is not evidence.
3. Recalculate derived numbers from their inputs, showing the formula. Treat a missing input or zero denominator as "cannot verify", not zero.
4. Mark each claim Correct, Wrong (with the right value) or Cannot verify (with what is missing).

## Judging the result

- Passing data checks means values are consistent and plausible. It does not prove they match the real market: `Price` has no source column and the seeds create synthetic history. Say so whenever reporting on prices.
- An empty table is missing data, not valid data.
- Never print passwords, tokens, keys or connection strings, even if they are found in a file. Name the location only.

## Report

Use the user's language level and keep it short:

```
**Verdict:** Valid | Problems found | Partly checked

| Area | Result | Evidence |
| --- | --- | --- |

**Problems:** what is wrong, where, and the suggested fix, worst first
**Not checked:** what and why
```

Omit an empty section. If fixes are needed, end by offering to make them.
