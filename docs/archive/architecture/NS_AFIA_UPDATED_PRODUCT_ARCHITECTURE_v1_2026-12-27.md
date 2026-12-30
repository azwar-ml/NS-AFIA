# NS-AFIA: Updated Product Architecture and Technical Reassessment

- **Date:** 2026-12-27
- **Repository state assessed:** `d:\KMI-30`, commit `2fad664`, plus two uncommitted changes
- **Companion document:** `NS-AFIA_PROJECT_DISCOVERY_AUDIT.md` (unchanged)
- **Nature of this document:** architecture only. No source, schema, dependency, environment or deployment change was made.

**How to read it**

| Label | Meaning |
| --- | --- |
| **Exists** | Verified in the repository or local database |
| **Proposed** | A recommendation. It is not built. |
| **Decision** | Needs the owner's answer; collected in [section 17](#17-major-risks-and-unresolved-decisions) |

| Status | Meaning |
| --- | --- |
| **Implemented** | Working code, verified by reading or tests |
| **Partial** | Some real logic; incomplete, switched off or without real data |
| **Mocked** | Interface only, with fixed or invented values |
| **Planned** | Described in the project documents or an empty folder; no code |
| **Missing** | Neither code nor a specific plan |

## Contents

0. [Executive summary](#0-executive-summary)
1. [Revised product definition](#1-revised-product-definition)
2. [Two-experience architecture](#2-two-experience-product-architecture)
3. [Public website](#3-public-website-sitemap-and-sections)
4. [Authenticated application modules](#4-authenticated-application-modules)
5. [Feature access and subscription matrix](#5-feature-access-and-subscription-matrix)
6. [Chatbot and Knowledge Assistant](#6-public-chatbot-and-knowledge-assistant)
7. [Knowledge repository database](#7-knowledge-repository-database-design)
8. [RAG and retrieval](#8-rag-and-retrieval-architecture)
9. [Market data](#9-market-data-architecture)
10. [Neuro-symbolic and agents](#10-neuro-symbolic-and-agent-architecture)
11. [Backend and frontend](#11-backend-and-frontend-architecture)
12. [Authentication, billing, entitlements](#12-authentication-billing-and-entitlements)
13. [Security requirements](#13-security-requirements)
14. [Existing versus missing](#14-existing-implementation-versus-missing-functionality)
15. [Implementation phases](#15-recommended-implementation-phases)
16. [Dependencies and integrations](#16-technical-dependencies-and-integrations)
17. [Risks and decisions](#17-major-risks-and-unresolved-decisions)
18. [Complexity and priorities](#18-complexity-and-priorities)

---

## 0. Executive summary

The two-experience vision fits the existing repository. **Keep Next.js, NestJS and PostgreSQL as a modular monolith and add one Python intelligence service.** No rebuild is needed.

The previous audit was re-verified and its main findings still hold: exposed keys, synthetic prices, a retired AI model, sign-up switched off, and no billing, agents or knowledge base. All 47 API tests, both type checks and both linters pass.

### What this reassessment adds

| # | New finding | Effect on the plan |
| --- | --- | --- |
| 1 | **PSX requires a licence for commercial use of its data, live or delayed, on websites and apps. Derived data also needs approval.** | Covers the public market section, and probably ratios, indicators and reports built from prices. Start the licensing conversation now. |
| 2 | **SECP made research analyst registration mandatory** in amendments reported in January 2026, with a wider definition of research reports. | Take legal advice before publishing company reports or buy/sell signals. |
| 3 | **Next.js 14 is no longer supported.** Version 15 receives security fixes only until 31 January 2027. | Upgrade to 16 before redesigning the website. |
| 4 | **pgvector is not available** in the local PostgreSQL 16, nor included in the Compose image. | The database image must change before the knowledge base is built. |
| 5 | **Changing a user's plan would sign them out everywhere.** Sessions are tied to `User.updatedAt`, and the plan is stored on `User`. | Move plan data off the `User` row before billing. |
| 6 | **Stripe does not appear to support Pakistan-registered businesses.** | Put payments behind a provider interface; evaluate a local gateway first. |

### Recommended order in one line

Secure the base → make accounts work → build the knowledge assistant while licensing proceeds → add real data → build real analysis → charge for it → add agents.

This differs from the suggested order in four ways, explained in [section 15](#15-recommended-implementation-phases). The most important: **the knowledge assistant moves earlier because it does not depend on licensed data**, and **payment moves later because there must be something real to sell**.

---

## 1. Revised product definition

> NS-AFIA is a financial research platform for Pakistan's equity market. It combines licensed data, deterministic calculations, explicit rules and language models to produce research in which every number is sourced and every conclusion can be checked.

| Element | Definition |
| --- | --- |
| First market | PSX. International equities and crypto come later. |
| Primary users | Individual investors and independent analysts **(Decision)** |
| Core promise | Shows its evidence, states uncertainty, and declines when evidence is insufficient |
| Not in scope | Trade execution, guaranteed returns, custody, autonomous trading |
| Commercial model | Free tier plus paid subscriptions |

### Principles that settle later arguments

1. **Code calculates; models explain.** No number shown to a user comes from a language model.
2. **Every material value has a source, date and unit.**
3. **A failure looks like a failure.** No canned analysis stands in for a real result.
4. **One implementation per capability**, used by both experiences.
5. **Access is decided in one place**, on the server.
6. **A feature is complete only when it works end to end** with real data, access control, error handling and tests.

---

## 2. Two-experience product architecture

```mermaid
flowchart TD
  subgraph Web["One Next.js application"]
    PUB["Public experience<br/>marketing, education, market snapshot, chatbot"]
    APP["Authenticated experience<br/>research, portfolio, assistant, billing"]
    ADM["Administration"]
  end
  PUB --> API
  APP --> API
  ADM --> API
  subgraph API["NestJS modular monolith"]
    ID[Identity]
    ENT[Entitlements and billing]
    MKT[Market data]
    KB[Knowledge]
    RES[Research]
    PF[Portfolio, watchlists, alerts]
  end
  API --> PG[(PostgreSQL + pgvector)]
  API --> RD[(Redis: cache, limits, queues)]
  RD --> WK[Workers]
  API --> PY["Python intelligence service<br/>calculations, rules, model gateway"]
  WK --> PY
  WK --> EXT[Licensed data and filings]
  PY --> LLM[Model providers]
```

### Why one web application

Route groups already separate the experiences: `(marketing)`, `(auth)`, `(workspace)`, `(terminal)` and `(admin)`. Splitting them would duplicate the design system, session handling and deployment for no present benefit.

Split later only if the two need different release schedules or teams.

### Shared services

| Shared service | Public use | Authenticated use |
| --- | --- | --- |
| Market data | Indices, top movers | Full market pages, company pages, portfolio values |
| Knowledge | Education chatbot, FAQ pages | Knowledge Assistant |
| Plan catalogue | Pricing page | Entitlement checks, billing page |
| Content | Education articles, videos | In-app help and onboarding |
| Research workflows | Approved sample report only | Full reports |

**Rule:** the public site may receive less data from a service. It must never have its own version of the logic.

---

## 3. Public website: sitemap and sections

### Sitemap

| Route | Purpose | Today |
| --- | --- | --- |
| `/` | Hero, introduction, market snapshot, showcase, videos, pricing preview | Exists; needs redesign |
| `/product`, `/features` | Modules and capabilities | Exists; merge into one |
| `/technology` | Architecture, neuro-symbolic approach | Exists; expand |
| `/research-philosophy` | Evidence and abstention principles | New |
| `/markets` | Public market overview | Exists as text only |
| `/learn`, `/learn/[topic]` | Financial education from the knowledge base | New |
| `/videos` | Overview and walkthrough | New |
| `/demo` | Interactive demonstration | Exists with illustrative data |
| `/solutions/*` | Audience pages | Exists |
| `/pricing` | Plans from the shared catalogue | Exists; hardcoded |
| `/faq`, `/contact`, `/about` | Support and credibility | Exists |
| `/docs` | Product documentation | New |
| `/privacy`, `/terms`, `/risk-disclosure` | Legal | Exists as drafts; needs legal review |

### Home page order

1. **Hero:** what it is, for whom, and three actions (Explore, Get Started, View Demo).
2. **Problem and approach:** why traditional research falls short, and how rules plus models help.
3. **Market snapshot:** real data with a visible timestamp and delay label.
4. **Product showcase:** real screens, each marked Available, Beta or Planned.
5. **Videos:** overview and walkthrough.
6. **Learn:** popular questions, with the chatbot as the next step.
7. **Plans, questions and sign-up.**

### Section specifications

#### Hero

| Item | Detail |
| --- | --- |
| Exists | `video-background.tsx`: a still image with a 360 KB, six-second loop that plays on click |
| Build | New footage or high-quality motion; muted autoplay on capable devices; poster image first |
| Requirements | Pause control, no autoplay with reduced motion or data saver, text contrast over every frame, main content visible before the video loads |
| Depends on | Brand direction and licensed or original footage |

#### Market overview

| Item | Detail |
| --- | --- |
| Exists | A home page strip that says "No verified live feed" |
| Build | A public snapshot endpoint with indices, top gainers, losers and most traded |
| Rules | Exclude illiquid and suspended stocks from movers; show source and "as of" time; show an unavailable state rather than old or invented values |
| Depends on | **PSX licence covering public display** |

#### Product showcase

Real screenshots generated from the staging application, so they cannot drift from the product. Status labels should come from one shared feature list. Existing showcase charts are illustrative and labelled; replace them as real modules ship.

#### Video centre

| Video | Content | When to produce |
| --- | --- | --- |
| Product overview | Vision, problem, technology, current and planned capabilities | After brand and positioning are settled |
| Product walkthrough | Registration, onboarding, a real research task and its result | **Only after the first complete workflow works in staging** |

Provide captions and transcripts. Record the app version in the walkthrough and refresh it when the interface changes. Use a video host for these longer files instead of storing them in the repository.

#### Education and FAQs

Pages are generated from **approved knowledge entries**, so the website, chatbot and assistant give the same answer. This also gives search engines useful content.

The current in-app FAQ (`faq-accordion.tsx`) claims live prices every 60 seconds and models trained on PSX data. Both are false and should be removed immediately.

#### Pricing and conversion

Read plans from the shared catalogue. Do not show a "Buy" action until payment works; keep the existing early-access wording until then.

---

## 4. Authenticated application modules

### Status at a glance

| # | Module | Status | First needed |
| --- | --- | --- | --- |
| 1 | Dashboard | Partial, with mocked panels | Phase 4 |
| 2 | PSX market overview | Partial, synthetic data | Phase 4 |
| 3 | Stock discovery and profiles | Partial; no company page | Phase 4 |
| 4 | Fundamental analysis | Mocked (illustrative DCF) | Phase 5 |
| 5 | Technical analysis | Planned; unused chart component exists | Phase 5 |
| 6 | Shariah screening | Partial; rules without data | Phase 5 |
| 7 | AI company research | Mocked in effect; the live path is broken | Phase 5 |
| 8 | Neuro-symbolic reasoning | Planned | Phase 5, basic; Phase 7, full |
| 9 | Autonomous research agents | Planned | Phase 7 |
| 10 | Portfolio | Planned | Phase 6 |
| 11 | Watchlists | Planned | Phase 4 |
| 12 | Alerts | Planned; unused table exists | Phase 6 |
| 13 | Knowledge Assistant | Planned | Phase 3 |
| 14 | Saved reports and conversations | Planned; unused table exists | Phases 3 and 5 |
| 15 | Research history | Planned | Phase 5 |
| 16 | Profile and settings | Partial; switched off locally | Phase 2 |
| 17 | Subscription and billing | Planned; pricing display only | Phase 2 entitlements, Phase 6 payment |

### Application navigation (proposed)

`Dashboard` · `Markets` · `Companies` · `Screener` · `Research` · `Portfolio` · `Assistant` · `Alerts` · `Account`

Merge `/dashboard` and `/terminal`, which are near duplicates. Rename "AI Committee" to "Research". Move `/health` to administration.

### Module details

#### 4.1 Dashboard

- **What:** a personal starting page with watchlist, portfolio, alerts, market state and recent research.
- **Why:** gives users a reason to return.
- **Exists:** `dashboard/page.tsx` with a company list and memo; a fixed 7.2 score and fixed macro risks.
- **Build:** real widgets; remove the invented score and macro panel.
- **Depends on:** market data, watchlists, research.
- **Integrates with:** a single dashboard endpoint that combines existing services.

#### 4.2 PSX market overview

- **What:** indices, movers, sectors, breadth and volume.
- **Why:** basic orientation, and the source of the public snapshot.
- **Exists:** `market-overview/page.tsx`, showing 10 companies with synthetic prices.
- **Build:** index and session data, movers with liquidity rules, sector views.
- **Depends on:** licensed data.
- **Integrates with:** public website, alerts, dashboard.

#### 4.3 Stock discovery and company profiles

- **What:** search, screener and a page per company.
- **Why:** the hub where every analysis is reached.
- **Exists:** search and `GET /stocks/:symbol`; no company route; several wrong company names.
- **Build:** `/companies/[symbol]` with Overview, Financials, Valuation, Technicals, Shariah, Research and Documents; a corrected company master.
- **Depends on:** instrument data and fundamentals.
- **Integrates with:** all analysis modules, watchlists, assistant.

#### 4.4 Fundamental analysis

- **What:** statements, ratios, trends, peers and valuation.
- **Why:** the core of evidence-based research.
- **Exists:** a browser-only DCF using a fixed cash flow of 1,000 for every company.
- **Build:** period-based statements; a Python calculation library with tested formulas; sector-specific methods, especially for banks; saved scenarios.
- **Depends on:** financial statements with periods, units and sources.
- **Integrates with:** company page, rules, research reports, screener.

#### 4.5 Technical analysis

- **What:** price charts, indicators and volume.
- **Why:** expected by active investors.
- **Exists:** `CandlestickChart.tsx`, never rendered.
- **Build:** a chart on the company page; indicators calculated on the server from adjusted prices.
- **Depends on:** price history adjusted for dividends, bonus shares and splits.
- **Integrates with:** company page, alerts, research.

#### 4.6 Shariah screening

- **What:** rule-based compliance with an explanation for each test.
- **Why:** a strong local differentiator, and the first real symbolic component.
- **Exists:** three ratio tests with correct handling of missing evidence. No input data.
- **Build:** business-activity, non-compliant investment and net-liquid-asset tests; rule versions, reporting periods, history and purification guidance.
- **Depends on:** detailed financial data and review by a qualified Shariah adviser.
- **Integrates with:** screener, research, portfolio.

Label results "NS-AFIA screening" and keep them separate from the official PSX index membership.

#### 4.7 AI company research

- **What:** a structured report with sourced facts, calculations, risks and open questions.
- **Why:** the main paid feature.
- **Exists:** `intelligence.service.ts`: one prompt to a retired model, then canned text.
- **Build:** the workflow in [section 10](#10-neuro-symbolic-and-agent-architecture), run in the background with progress.
- **Depends on:** fundamentals, calculations, rules, model gateway, queue.
- **Integrates with:** saved reports, assistant, usage limits.

#### 4.8 Neuro-symbolic reasoning

- **What:** model findings tested against explicit rules, with a readable trace.
- **Why:** the product's defining claim.
- **Exists:** nothing integrated.
- **Build:** a versioned rule registry, claim verification, conflict handling and abstention.
- **Depends on:** evidence store and calculations.
- **Integrates with:** research, Shariah, assistant.

#### 4.9 Autonomous research agents

- **What:** supervised workflows that plan and run multi-step research.
- **Why:** deeper research and continuous monitoring.
- **Exists:** empty folders.
- **Build:** a fixed workflow first, then bounded planning.
- **Depends on:** everything above, plus an evaluation set.
- **Integrates with:** research, alerts, administration.

#### 4.10 Portfolio

- **What:** holdings from recorded transactions, performance, allocation and risk.
- **Why:** makes research personal.
- **Exists:** `/portfolio` only redirects.
- **Build:** an append-only transaction ledger, cost basis, returns, dividends, CSV import.
- **Depends on:** adjusted prices, corporate actions, decimal money types.
- **Integrates with:** dashboard, alerts, research.

#### 4.11 Watchlists

- **What:** saved groups of companies.
- **Why:** low cost, high repeat use, and a base for alerts.
- **Exists:** nothing in code.
- **Build:** lists, items, limits by plan.
- **Depends on:** accounts and company data.
- **Integrates with:** dashboard, alerts.

#### 4.12 Alerts

- **What:** price, result, filing and research-change notices.
- **Why:** brings users back when something matters.
- **Exists:** an unused `UserAlert` table.
- **Build:** typed conditions, scheduled evaluation, deduplication, in-app and email delivery.
- **Depends on:** scheduled data, queue, email.
- **Integrates with:** watchlists, portfolio, research.

#### 4.13 Knowledge Assistant

See [section 6](#6-public-chatbot-and-knowledge-assistant).

#### 4.14 Saved reports, conversations and research history

- **What:** a library of past work, each item fixed as it was when created.
- **Why:** lets users compare views over time and gives an audit record.
- **Exists:** an unused `SavedMemo` table.
- **Build:** immutable report versions, conversation storage, export, deletion.
- **Depends on:** research and assistant.
- **Integrates with:** account data export, plan limits.

#### 4.15 Profile, settings, subscription and billing

See [section 12](#12-authentication-billing-and-entitlements).

---

## 5. Feature access and subscription matrix

**This matrix is a proposal.** Plan boundaries and limits are commercial decisions.

- **Preview:** a limited or sample view without an account
- **Limited:** available with a usage limit
- **—:** not available

| Feature | Public | Free | Investor | Professional | Admin role |
| --- | --- | --- | --- | --- | --- |
| Website, videos, documentation | Yes | Yes | Yes | Yes | Manage |
| Market snapshot | Yes, delayed | Yes | Yes | Yes | Manage sources |
| Full market overview | Preview | Yes | Yes | Yes | Manage |
| Company profile | Preview | Limited | Yes | Yes | Correct data |
| Education chatbot | Limited | Limited | Yes | Yes | Review quality |
| Knowledge Assistant with company data | — | Limited | Yes | Yes | Review quality |
| Fundamental analysis | Preview (sample) | Limited | Yes | Yes | Manage formulas |
| Technical analysis | — | Limited | Yes | Yes | — |
| Shariah result | Preview (method) | Summary | Full evidence | Full evidence | Manage rules |
| AI company research | Sample report | Limited | Monthly quota | Higher quota | Monitor |
| Reasoning trace | Sample | Summary | Yes | Yes | Inspect |
| Autonomous research | — | — | — | Quota | Control |
| Watchlists | — | Limited | Yes | Yes | — |
| Portfolio | — | — | Limited | Yes | — |
| Alerts | — | Limited | Yes | Yes | Monitor |
| Saved work and history | — | Limited | Yes | Yes | — |
| Exports | — | — | Limited | Yes | — |
| Billing | Pricing page | Upgrade | Manage | Manage | Support |

**Enterprise** should remain "Contact us" until organizations and tenant isolation exist.

**Notes**

- Administration is a **role**, not a plan. An admin should not gain paid features by accident, and a paying user gains no admin rights.
- Admins should not read private portfolios or conversations by default. Support access should be explicit and logged.
- Data licences may limit what each plan can see. Confirm before publishing the plans.

### Current inconsistencies

| Topic | Website | Database | Application |
| --- | --- | --- | --- |
| Plan names | Free, Investor, Professional, Enterprise | `FREE`, `PRO`, `INSTITUTIONAL` | Shows the database name |
| Plan location | `pricing.tsx`, hardcoded | Both `User.tier` and `Subscription.tier` | Copied into the token |
| Limits | None stated | `maxMemos` 10, `maxAlerts` 5 by default | Never checked |
| Annual price | 12 × monthly | None | Blueprint says 20% discount |
| Admin account | — | `INSTITUTIONAL` tier | Role and plan are mixed |

---

## 6. Public chatbot and Knowledge Assistant

### One knowledge system, two policies

| | Public chatbot | Knowledge Assistant |
| --- | --- | --- |
| Audience | Anyone | Signed-in users |
| Topics | Product, plans, education, general concepts | The same, plus company data and the user's own work |
| Knowledge | Approved **public** entries | Approved public and member entries |
| Tools | None | Read-only market data, calculations, research status, own portfolio |
| Memory | Current session, short retention | Saved conversations, user-controlled |
| Limits | By session and network address, with a site-wide daily budget | By plan |
| Personalized investment advice | Never | Never presented as advice |

### Request flow

```mermaid
flowchart TD
  Q[Question] --> S[Limits and safety checks]
  S --> I{Intent}
  I -->|education or product| R[Knowledge retrieval]
  I -->|current market value| M[Market data service]
  I -->|company analysis| W[Research workflow]
  I -->|what should I buy| P[Explain limits, offer education]
  I -->|off topic| D[Polite decline]
  R --> C{Confidence}
  C -->|high| V[Verified answer as written]
  C -->|medium| G[Model explains using retrieved entries only]
  C -->|low| A[Say it is not known, log the question]
  G --> K[Check citations and numbers]
  K -->|fails| A
```

For public visitors, the market route returns only licensed snapshot data with its timestamp. The research route shows a sample and invites sign-up.

### Static knowledge versus live data

| Question | Route | Source of the answer |
| --- | --- | --- |
| "What is the P/E ratio?" | Knowledge | Approved entry |
| "What is this company's P/E?" | Market data | Calculated, with price date and earnings period |
| "Is its P/E high?" | Calculation plus knowledge | Peer comparison, with an explanation |
| "Analyze this company" | Research workflow | Full report |
| "Should I buy it?" | Policy response | Evidence and risks, no instruction |

**Enforcement:** knowledge entries must not contain current prices or ratios. The entry form should warn when it finds dated figures, and worked examples must be marked as fictional.

### Module summary

- **What:** a trustworthy question-answering service for finance education and product help.
- **Why:** education, acquisition, support, and a distinctive asset that does not need market data.
- **Exists:** 11 hardcoded website questions and 8 in-app FAQ items. No chatbot, retrieval or embeddings.
- **Build:** knowledge schema, admin review, retrieval, model gateway, chat interface, evaluation set.
- **Depends on:** pgvector, Redis, a supported model provider, and people to write and verify content.
- **Integrates with:** education pages, FAQ, assistant, entitlements, analytics.

### Conversations

- Rewrite follow-ups into complete questions before searching ("what about banks?" becomes a full question).
- Keep a short window of recent turns, not the whole history.
- Store which entries and versions supported each answer.
- Let users delete conversations. Set a retention period for anonymous ones.

---

## 7. Knowledge repository database design

**Proposed. No schema was changed.** Tables sit in the existing PostgreSQL database, managed by Prisma.

```mermaid
erDiagram
  KnowledgeCategory ||--o{ KnowledgeCategory : parent_of
  KnowledgeCategory ||--o{ KnowledgeEntry : contains
  KnowledgeEntry ||--o{ KnowledgeVersion : has
  KnowledgeEntry ||--o{ KnowledgeAlias : known_as
  KnowledgeEntry ||--o{ KnowledgeRelation : relates
  KnowledgeVersion ||--o{ KnowledgeCitation : cites
  KnowledgeSource ||--o{ KnowledgeCitation : supports
  KnowledgeVersion ||--o{ KnowledgeChunk : split_into
  KnowledgeVersion ||--o{ KnowledgeReview : reviewed_in
  Conversation ||--o{ Message : contains
  Message ||--o{ MessageEvidence : used
  KnowledgeChunk ||--o{ MessageEvidence : referenced
  Message ||--o| AnswerFeedback : rated
  RetrievalLog ||--o| UnansweredQuestion : may_create
```

### Main tables

| Table | Key fields | Purpose |
| --- | --- | --- |
| `KnowledgeEntry` | slug, category, language, level, visibility, `publishedVersionId` | Stable identity of a concept or question |
| `KnowledgeVersion` | entry, number, question, short answer, detailed explanation, example, keywords, status, author, review-by date | Content; never edited after approval |
| `KnowledgeAlias` | entry, text, language, type | Synonyms, abbreviations, alternative phrasing |
| `KnowledgeRelation` | from, to, type | Prerequisite, related, contrasts with |
| `KnowledgeSource` | title, publisher, URL, date, reliability | Reusable references |
| `KnowledgeCitation` | version, source, location | Which source supports which content |
| `KnowledgeReview` | version, reviewer, decision, comment, time | Approval history |
| `KnowledgeChunk` | version, text, search vector, embedding, embedding model | What is actually searched |
| `RetrievalLog` | redacted query, intent, results, scores, route, latency | Quality measurement |
| `UnansweredQuestion` | grouped question, count, status, assigned entry | Editorial queue |

### Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> InReview
  InReview --> Draft: changes requested
  InReview --> Approved
  Approved --> Published
  Published --> Superseded: new version published
  Published --> Retired
```

**Rules**

1. Only published versions are searchable.
2. The author cannot approve their own financial or Shariah content.
3. At least one source is required to approve factual content.
4. Every entry has a review-by date; regulatory topics need shorter periods.
5. Model-drafted content is allowed, but is marked as such and needs human approval.

### Technical notes

- **pgvector is a prerequisite.** Local PostgreSQL 16.14 does not offer it, and `docker-compose.yml:3` uses `postgres:16-alpine`. Use an image that includes pgvector, and confirm support with the production host.
- `pg_trgm` and `unaccent` are available locally but not installed. Both help with misspellings and symbols.
- Prisma has no native vector type. Use an unsupported-type column with reviewed, parameterized raw SQL, kept in one repository class.
- Store the embedding model name with each vector so content can be re-embedded without downtime.

### Content plan

Volume matters less than accuracy. Start with **150–300 excellent entries** covering the questions users actually ask, then grow from the unanswered-question queue.

| Group | Examples |
| --- | --- |
| PSX and trading basics | Accounts, settlement, order types, indices |
| Company analysis | EPS, P/E, margins, cash flow, DCF |
| Technical analysis | Trends, moving averages, RSI and their limits |
| Shariah investing | Screening tests, purification |
| Risk | Diversification, liquidity, leverage |
| Using NS-AFIA | Features, plans, data delay, limitations |

**Decision:** language. Many users may ask in Urdu or Roman Urdu. If these matter at launch, choose a multilingual embedding model and include them in the evaluation set from the start.

---

## 8. RAG and retrieval architecture

### Pipeline

| Step | Method | Notes |
| --- | --- | --- |
| 1. Normalize | Clean text, expand aliases, detect language | "price earning" → P/E |
| 2. Classify intent | Rules first, small model if unclear | Routes live-data questions away |
| 3. Filter | Published, visibility, language | Applied in the query, **before** any model sees text |
| 4. Search | PostgreSQL full text plus vector similarity, in parallel | About 20 candidates from each |
| 5. Combine | Reciprocal rank fusion | Merges by rank, avoiding incompatible scores |
| 6. Rerank | Reranking model on the top results | Add only if evaluation shows a gain |
| 7. Decide | Calibrated confidence | Verified answer, explanation or abstention |
| 8. Generate | Structured output with entry references | Retrieved text only |
| 9. Verify | References exist; numbers appear in sources | Otherwise abstain |

**Filtering caution:** approximate vector indexes can return too few rows when filters are strict. Hundreds or a few thousand entries can be searched exactly, so begin **without** an approximate index and add one when measurements justify it.

### Confidence and abstention

Raw similarity is not a probability. Set thresholds from a labelled test set and combine:

- agreement between keyword and vector results
- the gap between first and second result
- whether an alias or exact question matched
- the reranker score, if used

### What Redis does

| Use | Key includes | Lifetime |
| --- | --- | --- |
| Query embeddings | Normalized text, model | Long |
| Retrieval results | Query, filters, knowledge revision | Medium |
| Verified public answers | Entry version, language | Until a new version |
| Rate limits and budgets | Session, user or network address | Window length |
| Market snapshot | Session date, revision | Short |

Publishing content increases the knowledge revision, so older cached results stop being used. Never cache personalized answers in a shared key. **If Redis is empty or down, answers must still be correct, only slower.** Rate limits need a safe fallback in that case.

### If the model is unavailable

Return the verified entry as written. Education remains useful without any model, which is a real benefit of a curated base.

### Measuring quality

Build a test set of at least 200 real questions before launch, including unanswerable ones, misspellings and attempts to obtain advice.

| Measure | Question it answers |
| --- | --- |
| Recall at 5 | Was the right entry found? |
| Supported-answer rate | Is every statement backed by an entry? |
| Correct abstention | Does it decline when it should? |
| Wrong-answer rate | How often is it confidently wrong? This is the critical one. |
| Routing accuracy | Did live-data questions avoid static content? |

Run the set automatically whenever the prompt, model, embeddings or retrieval change.

### Administration

| Screen | Function |
| --- | --- |
| Entries | Create, edit, compare versions, link related questions |
| Review queue | Approve, request changes, see expiring content |
| Categories and sources | Manage structure and references |
| Unanswered questions | Group, prioritize, turn into entries |
| Low confidence | Inspect retrieved results and scores |
| Quality | Popular questions, abstention rate, feedback, test results |
| Try it | Ask as public or member and see the full trace |

Access needs two permissions beyond today's roles: **editor** and **reviewer**.

---

## 9. Market-data architecture

### Current state

- 300 price rows for 10 companies, all synthetic, ending 18 May 2026.
- Live sync always returns 503 (`stocks.service.ts:173`).
- Historical ingestion has good validation, but no approved provider.
- Prices carry no source, so real and synthetic rows cannot be told apart.
- Company names are wrong for at least HBL, TRG and SBL.

### Licensing comes first

PSX's data page says commercial use of market data "on a live or delayed basis" requires a licence. It covers websites and applications, includes index levels, and requires approval for derived data. No fees are published.

| Route | For | Against |
| --- | --- | --- |
| PSX directly (`marketdatarequest@psx.com.pk`) | Clear rights | More integration work |
| Authorized vendor, for example Capital Stake | Offers prices, company financials, corporate actions, announcements and economic data by API | Rights to display and redistribute must still be confirmed; no published price |
| Scraping public pages | None for a commercial product | No rights, fragile. **Do not use.** |

**Ask any provider about:** public website display, logged-in display, delay length, index values, history depth, financial statements, storage rights, derived analytics, use in AI prompts, export rights, and rights after the contract ends.

### Pipeline

```mermaid
flowchart LR
  P[Provider adapter] --> RAW[(Raw payload, unchanged)]
  RAW --> V[Validate and map identifiers]
  V -->|valid| N[(Normalized tables)]
  V -->|invalid| QN[Quarantine and alert]
  N --> ADJ[Corporate-action adjustment]
  ADJ --> SNAP[(Daily snapshots and movers)]
  SNAP --> API[Market data module]
  API --> PUB[Public site]
  API --> APP[Application]
```

### Data model (proposed)

| Table | Purpose |
| --- | --- |
| `Issuer`, `Instrument` | Company separate from listing; exchange, currency, asset class |
| `InstrumentAlias` | Symbol changes and provider identifiers |
| `PriceBar` | Raw prices with source, batch and session date |
| `CorporateAction` | Dividends, bonus, rights, splits |
| `IndexDefinition`, `IndexMembership`, `IndexBar` | Members with from and to dates; index levels |
| `FinancialPeriod`, `FinancialFact` | Statement values by period, unit, basis and version |
| `SourceDocument` | Filings with file hash and page references |
| `IngestionRun`, `DataIssue` | Monitoring and corrections |
| `TradingCalendar` | Sessions and holidays; would have rejected the weekend prices |

Use decimal types for money. Plain PostgreSQL is enough: 500 instruments over 20 years is roughly 2.5 million daily rows. TimescaleDB is not needed.

### Rules

1. Every value returned includes `asOf`, `source` and `delay`.
2. Keep as-reported values and restatements; never overwrite them silently.
3. Separate the observation date from the date it became known, to avoid look-ahead bias later.
4. Block synthetic data from staging and production, and mark it visibly in development.
5. If data is stale, say so. If it is missing, show nothing.

### Module summary

- **What:** the single source of market and company facts.
- **Why:** every analysis and both experiences depend on it.
- **Exists:** basic tables, one validated ingestion path and a faulty index import.
- **Build:** adapter, model, scheduler, calendar, quality checks, snapshot endpoint.
- **Depends on:** a signed data agreement, queue and workers.
- **Integrates with:** public site, all analysis, portfolio, alerts, assistant.

---

## 10. Neuro-symbolic and agent architecture

### What makes it neuro-symbolic

The model and the rules must **affect each other's result**. A model beside a rule checker is not enough.

```mermaid
flowchart TD
  T[Research request] --> DS{Enough valid data?}
  DS -->|no| AB[Abstain, list what is missing]
  DS -->|yes| F[Collect facts with sources]
  F --> CALC[Deterministic calculations]
  CALC --> RULE[Rule evaluation]
  RULE --> H[Model proposes claims as structured output]
  H --> CV[Verify each claim]
  CV -->|unsupported| REV[Revise once, or remove]
  REV --> CV
  CV -->|conflicts with a rule| CON[Record conflict, lower confidence or withhold]
  CV -->|supported| REP[Compose report]
  CON --> REP
  REP --> SAVE[(Report and full trace)]
```

### Components

| Component | Responsibility | Technology |
| --- | --- | --- |
| Fact pack | A fixed, sourced set of inputs for one run | PostgreSQL |
| Calculation library | Ratios, valuation, indicators, risk | Python, tested against references |
| Rule registry | Versioned rules with inputs, sector and severity | Python with typed definitions |
| Model gateway | Providers, prompts, budgets, timeouts, logs | Python |
| Claim verifier | Matches claims to facts and rules | Mostly deterministic |
| Trace store | Data, formula, rule, prompt and model versions | PostgreSQL |

### Rule types

| Type | Example | On failure |
| --- | --- | --- |
| Data sufficiency | Five annual periods for a trend claim | Abstain |
| Accounting identity | Assets = liabilities + equity, within tolerance | Quarantine data |
| Applicability | Do not apply a standard industrial DCF to a bank | Block method |
| Shariah | Debt to assets no more than 33% | Report result |
| Consistency | A "low debt" claim against measured leverage | Revise or remove claim |
| Policy | No instruction to buy or sell | Block wording |

### Claim format

Each claim holds its text, type, fact references, calculation references, confidence and known counter-evidence. **A claim without references cannot be published.**

### Agents: three stages

| Stage | Capability | Condition to move on |
| --- | --- | --- |
| A. Workflow | Fixed steps, one model role | Beats the baselines on the evaluation set |
| B. Bounded planning | The model selects from approved read-only tools within step, time and cost limits | Reliable tool use; stable cost |
| C. Autonomous monitoring | Runs on new filings or price events and reports changes | Low false-alert rate; human review in place |

The blueprint names 18 agent roles. Treat them as **responsibilities**. Most are ordinary code. Start with a researcher role and a deterministic verifier, and add a role only when it measurably improves results.

**Orchestration:** store run state in PostgreSQL and use queue workers at stage A. Consider an agent framework at stage B, when branching and resuming justify it.

### Controls

- Tools are allow-listed, typed and read-only. No shell, open web access or database credentials.
- Each run has limits for steps, tokens, time and cost.
- Filings and news are treated as untrusted text, never as instructions.
- Runs can be cancelled and replayed from stored inputs.
- Agents cannot change rules, prompts, plans or deployed models.

### Proof

Compare three systems on the same companies and dates: **model only**, **rules only**, and **combined**. Measure factual accuracy, unsupported claims, correct abstention and reviewer preference. This is also the strongest result for the academic work. If the combined system does not win, the claim should not be made.

### Module summary

- **What:** turns verified data into checked, explained research.
- **Why:** the differentiator and main paid value.
- **Exists:** three Shariah ratio rules; one broken model call; no Python code.
- **Build:** the service, library, registry, gateway, verifier, traces and evaluation.
- **Depends on:** real financial data.
- **Integrates with:** company pages, assistant, alerts, usage limits.

---

## 11. Backend and frontend architecture

### Decision: modular monolith plus one Python service

| Option | Verdict |
| --- | --- |
| NestJS only | Rejected: weak ecosystem for financial and document work |
| Rewrite in Python, as the blueprint suggests | Rejected: discards working authentication, tests and guards for little gain |
| **NestJS plus one Python service** | **Recommended** |
| Microservices | Rejected: operational cost without a scaling need |

**Extract a service only when** it needs different scaling, isolation, release timing or ownership, and measurement shows it. Document processing is the likeliest first candidate.

### Division of responsibility

| NestJS | Python |
| --- | --- |
| Identity, plans, usage | Financial calculations |
| All product data and permissions | Rules and verification |
| Knowledge content and retrieval queries | Embeddings, reranking, generation |
| Portfolios, watchlists, alerts | Research workflow steps |
| Public API | Document extraction |

The Python service is private, holds the model provider keys, and does not decide user access. NestJS sends it the data it is allowed to use.

### Backend modules (proposed)

Existing empty folders in `apps/api/src/modules/` already match much of this.

| Module | Folder today | Status |
| --- | --- | --- |
| `auth`, `users` | `auth` has code; `users` empty | Extend |
| `subscriptions` (entitlements), `billing` | Empty | Build |
| `market` | Has code; also holds AI and Shariah logic | Split responsibilities |
| `companies`, `financials` | Empty | Build |
| `knowledge` | None | Build |
| `intelligence` (research runs) | Empty | Build; move memo logic here |
| `portfolios`, `watchlists` | `portfolios` empty | Build |
| `notifications` (alerts) | Empty | Build |
| `admin`, `health` | `health` has code | Extend |

**Module rules:** a module does not read another module's tables directly. It calls its service or reacts to an event.

### Background work

Use a Redis-backed queue with **two worker types**: ingestion and research. Run them as separate processes from the same codebase. For critical events such as payments, save an event record in the same database transaction so it cannot be lost.

Redis serves both cache and queues. Use separate instances or settings in production, because cached data may be evicted but queued jobs must not be.

### API standards

- Version new endpoints under `/v1`.
- Generate an OpenAPI description and a typed web client into `packages/contracts`, which is empty today.
- Use typed request bodies, bounded page sizes and one error format.
- Return long work as a run ID, with progress by server-sent events.

### Frontend

| Area | Recommendation |
| --- | --- |
| Framework | **Upgrade Next.js 14 to 16 before the redesign** |
| Public pages | Server-rendered; market snapshot revalidated on a schedule |
| Application | Keep client data fetching with TanStack Query |
| Design system | One token set in `packages/ui`, with public and application themes |
| Brand | Replace "KMI-30 Alpha v4.0" with NS-AFIA |
| Forms | `react-hook-form` and `zod` are installed but unused; adopt or remove them |
| Access | Hide or preview locked features, but always enforce on the server |

**Known upgrade work:** asynchronous `params` and `searchParams` in `(marketing)/[...page]/page.tsx`, the `middleware.ts` convention, the `next lint` script used in CI, React 19 compatibility and Framer Motion 10. Check each against the official upgrade guide.

### Environments and operations

| Need | Today | Proposed |
| --- | --- | --- |
| Environments | Local only | Local, staging, production |
| Migrations | Manual; none in Compose | Reviewed step before release |
| Monitoring | None | Errors, traces, uptime, queue depth |
| Product health | None | Data freshness, answer quality, model cost |
| Backups | None automated | Automated, with restore tests |

Carry one request ID through the web app, API, queue and Python service.

---

## 12. Authentication, billing and entitlements

### Authentication

**Keep** the current design: bcrypt, HttpOnly cookies, hashed codes, Google with PKCE, server-side roles.

**Change before enabling sign-up:**

| Item | Reason |
| --- | --- |
| **Set the password after email verification** | Closes the account takeover flaw |
| **Add a dedicated `sessionVersion`** | Today any change to the `User` row ends all sessions |
| Add sliding or refresh sessions | Users are signed out after 30 minutes, even while active |
| Verify existing password accounts by email | They cannot reset passwords today |
| Add account deletion and data export | Expected for a paid product |
| Require MFA for administrators | Admin access is high impact |

- **Exists:** login, roles, codes, onboarding and Google code. Sign-up is off: `AUTH_V2_ENABLED` is unset, and only the baseline migration is applied locally.
- **Depends on:** a verified email domain and the approved migration.
- **Integrates with:** entitlements, audit log, every private feature.

### Entitlement model (proposed)

```mermaid
erDiagram
  Plan ||--o{ PlanVersion : has
  PlanVersion ||--o{ PlanEntitlement : grants
  Feature ||--o{ PlanEntitlement : defined_by
  PlanVersion ||--o{ Subscription : sold_as
  User ||--o{ Subscription : holds
  User ||--o{ EntitlementOverride : may_have
  User ||--o{ UsageRecord : consumes
  Subscription ||--o{ Invoice : billed_by
  Invoice ||--o{ Payment : settled_by
  PaymentEvent }o--|| Subscription : updates
```

| Concept | Rule |
| --- | --- |
| `Feature` | A stable key such as `research.report.create` |
| `PlanEntitlement` | On or off, a limit, and a reset period |
| `PlanVersion` | Price or limit changes create a version; existing subscribers keep theirs until moved |
| `EntitlementOverride` | Temporary grants for trials, support and pilots, with expiry and reason |
| `UsageRecord` | One record per use, with an idempotency key |

### One decision point

```text
EntitlementService.check(user, feature)    -> allowed, reason, remaining, resetsAt
EntitlementService.reserve(user, feature)  -> reservation
EntitlementService.commit(reservation)     on success
EntitlementService.release(reservation)    on failure
```

- Controllers declare the feature they need; a shared guard calls the service.
- No code outside this module compares plan names.
- Reservations prevent parallel requests from exceeding a quota, and failed work is not charged.
- Workers check again before expensive steps.
- The pricing page, account page and guard all read the same catalogue.
- Read plans on the server instead of trusting the token.

### Subscription states

```mermaid
stateDiagram-v2
  [*] --> Free
  Free --> Trialing: trial starts
  Free --> Active: payment confirmed
  Trialing --> Active: payment confirmed
  Trialing --> Free: trial ends
  Active --> PastDue: renewal fails
  PastDue --> Active: payment recovered
  PastDue --> Free: grace period ends
  Active --> Cancelling: user cancels
  Cancelling --> Active: user resumes
  Cancelling --> Free: period ends
```

| Event | Behaviour |
| --- | --- |
| Upgrade | Immediate, after payment confirmation |
| Downgrade | At period end |
| Over the lower limit | Keep existing data readable; block new items |
| Expiry | Return to Free. **Never delete user data because of expiry.** |
| Failed renewal | Retry and notify during a grace period |

### Payments

| Option | Assessment |
| --- | --- |
| Stripe | Reported as unavailable to Pakistan-registered businesses; possible with a foreign company |
| Local gateway such as Safepay | Reported to support PKR subscriptions; **evaluate first** |
| Merchant of record such as Paddle | Handles international tax; reports on Pakistani sellers conflict |
| Bank transfer with manual activation | Acceptable for early pilots and institutions |

The payment findings come from secondary sources. Confirm directly with each provider.

**Requirements:** hosted checkout so card data never reaches NS-AFIA; signed and deduplicated webhooks; access granted from the verified webhook, not the browser redirect; daily reconciliation; a sandbox test for each state above.

- **Exists:** `User.tier`, an unused `Subscription` table and a static pricing page.
- **Build:** catalogue, guard, usage, billing adapter, invoices, customer and admin screens.
- **Depends on:** a legal entity, merchant approval, tax advice and final plans.
- **Integrates with:** all gated features, notifications, analytics.

---

## 13. Security requirements

### Critical blockers now

| # | Issue | Verified today | Action |
| --- | --- | --- | --- |
| 1 | Gemini and NewsAPI keys in `.env.example`, also on `origin/main` | Still present, still match local keys | **Revoke both.** Deleting the file text is not enough. |
| 2 | Apparent admin password in uncommitted `README.md:115` | Still present | Remove and change it |
| 3 | Sign-up account takeover (`account-flows.service.ts:131`) | Still present | Fix before enabling sign-up |
| 4 | No rate limits outside some auth and contact routes | Still present | Apply globally with Redis |
| 5 | Unsupported Next.js version | New | Upgrade |
| 6 | Invented memos, including for unknown symbols | Still present | Replace with an honest unavailable state |

### Requirements by area

| Area | Requirement |
| --- | --- |
| Secrets | Managed secret store, separate keys per environment, scanning in CI, strength check at startup |
| Accounts | MFA for admins, sign-in and admin audit log, consistent responses that do not reveal accounts |
| Authorization | Every private query filtered by owner; automated tests that one user cannot read another's data |
| Web | Content Security Policy, HSTS, safe rendering of model output, strict origin checks |
| API | Global limits, bounded queries, typed bodies, timeouts and size limits on external calls |
| Network | Correct proxy settings, so visitor limits use the real address |
| Documents | Type and size checks, isolated parsing, protection against internal network requests |
| Payments | Hosted card entry, signed webhooks, replay protection |
| Privacy | Data inventory, retention, deletion, provider agreements |
| Supply chain | Dependency scanning, locked versions, reviewed updates |

### AI-specific requirements

| Threat | Control |
| --- | --- |
| Prompt injection in questions, filings or news | Separate instructions from content; no tools in the public bot; allow-listed tools elsewhere |
| Access to restricted content | Permission filter inside the database query |
| Invented numbers | Numbers inserted from facts, then checked |
| Cost abuse of the public bot | Session and address limits, challenge on abuse, site-wide daily cap, verified answers without a model |
| Private data sent to providers | Send the minimum; exclude identity; review provider retention terms |
| Personalized advice | Policy rules, wording checks, clear disclosures |

### Regulatory position

PSX licensing and SECP registration are **product design constraints**, not final paperwork. Coverage of the January 2026 SECP amendments says research analysts must register and that the scope of research reports was widened. The regulation text was not reviewed, and it is **unknown** how it treats automated research.

**Until counsel confirms otherwise:** publish evidence, calculations and risks without buy, sell, hold or target-price outputs. The current memo design asks for all of these (`intelligence.service.ts:194`).

---

## 14. Existing implementation versus missing functionality

### Public website

| Requirement | Status | Gap |
| --- | --- | --- |
| Cinematic hero | Partial | Click-to-play short loop; needs new media |
| Product introduction | Implemented | Needs stronger problem and differentiation content |
| Market overview | Missing real data | Licence and pipeline |
| Product showcase | Mocked, labelled | Needs real screens |
| Overview and walkthrough videos | Missing | Production; walkthrough needs a working product |
| Education | Partial | 11 short questions only |
| Public chatbot | Missing | Everything |
| Pricing | Mocked, labelled provisional | Shared catalogue |
| Sign-up and login pages | Implemented; sign-up switched off | Fix, migrate, configure email |
| Documentation | Missing | Everything |
| Legal pages | Partial | Drafts; legal review |

### Platform

| Capability | Status | Evidence |
| --- | --- | --- |
| Password login, roles, session checks | Implemented | `modules/auth`; HTTP tests pass |
| Verified sign-up, reset, passwordless, onboarding | Partial | Built, off, and contains a security flaw |
| Google sign-in | Partial | Built, not configured |
| Entitlements | Missing | No code reads limits |
| Payments | Planned | No payment code |
| Redis cache | Partial | Configured; never used |
| Queue and workers | Planned | Empty folders; no scheduled jobs |
| Python service | Planned | No Python files |
| Vector search and RAG | Planned | Extension unavailable; no code |
| Knowledge administration | Missing | No code |
| Admin console | Partial | Sync buttons, logs, account and inquiry lists |
| Observability | Planned | Empty monitoring folder |
| Tests | Partial | 47 API tests with mocks; no web or end-to-end tests |
| CI | Partial | Workflow defined; hosted result not checked |
| Deployment | Partial | Dockerfiles; no target, migrations step or account settings |

### Keep, change, replace

| Keep | Change | Replace |
| --- | --- | --- |
| Monorepo and route groups | Next.js version | Canned memos |
| NestJS authentication core | Sign-up order and session version | Hardcoded pricing |
| Shariah missing-evidence logic | Schema for sources and periods | Synthetic data and seeds |
| Price validation rules | `market` module boundaries | Fixed DCF, score and macro panels |
| Honest public labelling | Brand in the application | In-app FAQ |

---

## 15. Recommended implementation phases

### Changes to the suggested order

| Suggested | Recommended | Reason |
| --- | --- | --- |
| Website redesign with market data in Phase 2 | Accounts and website first; market section later | Data depends on a licence with an unknown timeline and should not block progress |
| Knowledge base in Phase 5 | **Phase 3** | Needs no licensed data; proves retrieval, verification and the model gateway early |
| All subscriptions in Phase 3 | **Entitlements in Phase 2, payment in Phase 6** | Access rules must exist before features; charging must wait for value |
| Testing and monitoring in Phase 7 | **From Phase 1 onwards** | Adding them last is costly and risky |

```mermaid
flowchart LR
  P0[0 Contain] --> P1[1 Foundation]
  P1 --> P2[2 Accounts, entitlements, website]
  P2 --> P3[3 Knowledge and chatbot]
  P2 --> P4[4 Market data]
  L[Data licence] --> P4
  P3 --> P5[5 Verified research]
  P4 --> P5
  R[Legal opinion] --> P5
  P5 --> P6[6 Personal tools and paid launch]
  M[Merchant approval] --> P6
  P6 --> P7[7 Agents and expansion]
```

### Start immediately, in parallel

- Data licence enquiries
- Legal opinion on research publication
- Payment provider eligibility
- Knowledge content writing and reviewer selection

### Phase 0: Contain

**Build:** revoke keys; remove the password; replace canned memos and false FAQ claims; correct company names; label synthetic data.

**Exit:** exposed credentials no longer work, and nothing invented is shown as real.

### Phase 1: Foundation

**Build:** Next.js 16; global limits and bounded queries; Redis in real use; queue and worker process; database image with pgvector; typed API contracts; secret management; staging; error tracking; backups; end-to-end test setup; minimal Python service with health check and model gateway.

**Exit:** a change moves through CI to staging, a job runs from API to worker to Python, and a backup has been restored.

### Phase 2: Accounts, entitlements and website

**Build:** corrected sign-up; session version and renewal; email; plan catalogue and guard; usage records; unified brand and design system; new home page; overview video; legal page review.

**Exit:** a new visitor can register, verify, onboard and reach a feature limited by plan. Pricing reads from the catalogue.

### Phase 3: Knowledge and assistant

**Build:** knowledge schema and administration; 150–300 approved entries; hybrid retrieval; evaluation set; public chatbot; signed-in assistant for education; saved conversations; education pages.

**Exit:** agreed quality thresholds are met, including abstention. Answers still work with the model switched off.

### Phase 4: Market data

**Build:** provider adapter; instrument and period-based schema; calendar; scheduled ingestion; quality checks; company pages; charts; watchlists; public market snapshot.

**Entry:** signed data agreement. **Exit:** displayed values reconcile to the source, stale data is flagged, and synthetic rows are absent from staging and production.

### Phase 5: Verified research

**Build:** calculation library; ratios and valuation; technical indicators; complete Shariah rules; rule registry; claim verification; background reports with trace; sample public report; research history; company questions in the assistant.

**Entry:** legal position confirmed. **Exit:** for a pilot set of 10–20 companies, every number is traceable and the combined system beats both baselines.

### Phase 6: Personal tools and paid launch

**Build:** portfolio ledger; alerts; exports; payment adapter; billing screens; reconciliation; walkthrough video; load and security testing.

**Exit:** the full journey works in production, from visit to payment to report to cancellation, and an independent security review has no open critical findings.

### Phase 7: Agents and expansion

**Build:** bounded planning; event-triggered research; backtesting; knowledge graph if justified; organizations; international markets, then crypto.

**Exit:** set per capability, using the stage conditions in section 10.

### First vertical slice

If only one thing is built after Phase 2, build this: **a visitor asks what P/E means, receives a verified answer, signs up, and is shown a real company's P/E with its calculation, price date, reporting period and source.** It exercises both experiences and nearly every boundary in this design. The last step needs licensed data.

### Definition of done

A feature is complete only when it has real data, server-side access checks, loading, empty, error and stale states, automated tests, monitoring, documentation, and accurate public labelling.

---

## 16. Technical dependencies and integrations

| Dependency | Needed for | State today | Type |
| --- | --- | --- | --- |
| **PSX data licence** | Market section, analysis, portfolio | None found | Commercial blocker |
| **SECP legal opinion** | Reports, signals | None found | Legal blocker |
| Financial statement data | Fundamentals, Shariah, research | None | Commercial |
| Merchant account | Paid plans | None found | Commercial |
| PostgreSQL with pgvector | Knowledge base | Unavailable locally | Technical |
| Redis | Limits, cache, queue | Configured; no listener seen locally | Technical |
| Model provider | Assistant, research | Key exposed; model retired | Technical |
| Embedding model | Retrieval | None | Technical |
| Email provider and domain | Sign-up, alerts, billing | Code exists; not configured | Technical |
| Google credentials | Google sign-in | Code exists; not configured | Optional |
| Object storage | Filings, exports | None | Technical |
| Hosting | Staging, production | None found | Technical |
| Video production and hosting | Hero, video centre | Short loop only | Content |
| Finance and Shariah reviewers | Knowledge, rules | Unknown | People |

**Model choice:** configure the provider and model instead of hardcoding them. Select using the evaluation set, cost, latency, Urdu ability and data terms. The current failure, a hardcoded model that was retired, is the reason.

---

## 17. Major risks and unresolved decisions

### Risks

| Risk | Likelihood | Impact | Response |
| --- | --- | --- | --- |
| Data licence is costly, slow or excludes AI use | High | Critical | Ask first; build Phases 1–3 without it; keep adapters replaceable |
| Research output needs registration | Medium to high | Critical | Early legal opinion; no signals until settled |
| Confident wrong answers | Medium | High | Verified entries, checks, abstention, evaluation |
| Scope exceeds capacity | High | High | One vertical slice; strict exit conditions |
| Exposed keys are misused | High | High | Revoke today |
| Neuro-symbolic benefit is not shown | Medium | High | Compare against baselines early in Phase 5 |
| Knowledge content becomes the bottleneck | High | Medium | Named owner, small quality set, review schedule |
| Public chatbot cost or abuse | Medium | Medium | Verified answers first, limits, daily cap |
| Payment approval fails | Medium | High | Two providers; manual option for pilots |
| Financial statements are inconsistent | High | High | Validation, quarantine, small pilot set |
| Marketing runs ahead of the product | Medium | High | One feature-status list drives all labels |

Likelihood and impact are architectural judgements, not measurements.

### Decisions needed

| # | Decision | Recommendation | Needed before |
| --- | --- | --- | --- |
| 1 | Data provider and rights | Ask PSX and one authorized vendor together | Phase 4 |
| 2 | Signals or research only | Research only at launch | Phase 5 |
| 3 | First audience | Individual investors and independent analysts | Phase 2 |
| 4 | Languages | English first; design for Urdu and test Roman Urdu | Phase 3 |
| 5 | Plan names and limits | Use Free, Investor, Professional; Enterprise by contact | Phase 2 |
| 6 | Annual discount | Choose one; the site and blueprint disagree | Phase 6 |
| 7 | Business entity and payment route | Confirm entity, then test a local gateway | Phase 6 |
| 8 | Who approves financial and Shariah content | Name two reviewers | Phase 3 |
| 9 | Brand | NS-AFIA everywhere | Phase 2 |
| 10 | Hosting and data location | Managed services; confirm legal needs | Phase 1 |

---

## 18. Complexity and priorities

Complexity is **relative**: S, M, L or XL. No calendar estimates are given, because team size, budget and licence timing are unknown.

| Work | Complexity | Priority | Main difficulty |
| --- | --- | --- | --- |
| Revoke keys, remove invented content | S | **P0** | Discipline |
| Sign-up fix and session version | S | **P0** | Security testing |
| Global limits, bounded queries | S | **P0** | Proxy setup |
| Next.js 16 upgrade | M | **P0** | Breaking changes |
| Staging, monitoring, backups | M | **P0** | Operations |
| Queue and Python service skeleton | M | **P0** | Clear contracts |
| Entitlement system | M | **P1** | Concurrency, plan changes |
| Website redesign | M | **P1** | Design and media |
| Knowledge schema and administration | M | **P1** | Review workflow |
| Knowledge content | L | **P1** | Expert time |
| Retrieval, chatbot, assistant | L | **P1** | Quality measurement |
| Market data platform | L | **P1** | Licence, data quality |
| Financial statements | XL | **P1** | Inconsistent filings |
| Company pages and charts | M | **P1** | Needs data |
| Calculation library | L | **P1** | Correctness by sector |
| Complete Shariah screening | M | **P1** | Data and expert review |
| Verified research workflow | XL | **P1** | Verification, evaluation |
| Watchlists | S | **P1** | None significant |
| Payments and billing | L | **P2** | Merchant approval, edge cases |
| Alerts | M | **P2** | Reliability |
| Portfolio | L | **P2** | Corporate actions, returns |
| Planning agents | XL | **P3** | Reliability, cost |
| Backtesting | L | **P3** | Point-in-time data |
| Organizations | L | **P3** | Tenant isolation |
| International equities, crypto | XL | **P3** | New data, rules and regulation |

### The critical path

**Data licence → financial statements → calculations → verified research → paid launch.**

Engineering cannot shorten the first step, so it should begin before any further development. The website, accounts and knowledge assistant can all proceed while it is pending.

### Bottom line

The existing application is a sound base for both experiences. The vision is achievable if each layer is made real before the next is added. The first public proof should be an assistant that answers correctly and admits what it does not know. The first paid proof should be one research report in which every number can be traced.

---

## Appendix: verification and sources

### Checks run

| Check | Result |
| --- | --- |
| Repository state | Unchanged since the audit; same two uncommitted files |
| API tests | 47 of 47 passed |
| API and web type checks, linting | Passed |
| Local database, read-only | PostgreSQL 16.14; baseline migration only; 300 prices, 90 on weekends; no stored memos |
| Exposed key check | Still present and matching local values; validity not tested |

### Not verified

- Production builds, containers, browser behaviour and hosted CI
- External provider calls and any deployed environment
- Dependency vulnerabilities; no advisory scan was run
- Licence fees, SECP regulation text and payment provider eligibility
- The Next.js 16 changes listed in section 11, which come from general knowledge and need checking against the upgrade guide

### External sources

**Read directly**

- [Next.js support policy](https://nextjs.org/support-policy)
- [PSX data services](https://www.psx.com.pk/psx/product-and-services/data-services-vending)
- [Capital Stake data solutions](https://www.capitalstake.com/data-solutions)
- [ProPakistani: SECP research analyst registration](https://propakistani.pk/2026/01/08/research-analysts-to-require-secp-registration-under-new-rules/) (news report, not the regulation)

**Read as search summaries only**

- [Gemini API changelog](https://ai.google.dev/gemini-api/docs/changelog): retired model
- [SECP Shariah screening press release](https://www.secp.gov.pk/wp-content/uploads/2026/03/Press-Release-Feb-26-SECP-Revises-Shariah-Screening-Criteria-for-PSX-KMI-All-Share-Index.pdf): 33% debt limit
- [Payment gateways in Pakistan](https://ismailblogger.com/blog/payment-gateways-in-pakistan/) and [Building a global SaaS from Pakistan](https://waqaruddin.com/2026/Building-a-Global-SaaS-from-Pakistan): payment options
- [Supabase: hybrid search](https://supabase.com/docs/guides/ai/hybrid-search): combining keyword and vector results
- [AWS Builder: hybrid search with pgvector](https://builder.aws.com/content/3Mf21G69IDoOYFs4fWNjB19UYMj/hybrid-search-on-rds-for-postgresql-with-pgvector-one-database-two-kinds-of-search): fusion and filtered search
