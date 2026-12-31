# NS-AFIA documents

Start with the [build plan](BUILD_PLAN.md). It is the only plan and it wins when documents disagree.

## Current documents

| Document | Use it for |
| --- | --- |
| [BUILD_PLAN.md](BUILD_PLAN.md) | What is done, what is next, the owner's decisions, and what each phase needs from the owner |
| [CONTINUE.md](CONTINUE.md) | Where the work stopped on 2026-12-31: what is live, what is not tested, next steps, commands, and what the owner must decide |
| [CHANGELOG.md](CHANGELOG.md) | Short list of what changed, newest first |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to work in this repository: branches, checks, where rules live |
| [NS_AFIA_UPDATED_PRODUCT_ARCHITECTURE.md](NS_AFIA_UPDATED_PRODUCT_ARCHITECTURE.md) | Product architecture v2: modules, plan matrix (section 5), data, AI, billing, regulation. A design reference, not a status report |
| [product/NS_AFIA_PUBLIC_WEBSITE_IMPLEMENTATION_BLUEPRINT.md](product/NS_AFIA_PUBLIC_WEBSITE_IMPLEMENTATION_BLUEPRINT.md) | Website blueprint: page list, video plan, chatbot, tools and costs |
| [product/NS-AFIA_MASTER_PRODUCT_BLUEPRINT.md](product/NS-AFIA_MASTER_PRODUCT_BLUEPRINT.md) | Long-term feature list. A target, not a description of what exists |
| [design/DESIGN_SYSTEM.md](design/DESIGN_SYSTEM.md) | Colours, type and spacing tokens, status labels, style files, public components, design rules |
| [design/MEDIA_ASSET_REGISTRY.md](design/MEDIA_ASSET_REGISTRY.md) | Where every image, video and font came from, and its licence |
| [architecture/AUTHENTICATION_ARCHITECTURE.md](architecture/AUTHENTICATION_ARCHITECTURE.md) | How sign-in, codes, sessions and Google sign-in work |
| [architecture/PUBLIC_WEBSITE_ARCHITECTURE.md](architecture/PUBLIC_WEBSITE_ARCHITECTURE.md) | Page addresses, and how public pages get their data |
| [api/API_REFERENCE.md](api/API_REFERENCE.md) | API addresses and who may call them |
| [development/LOCAL_DEVELOPMENT.md](development/LOCAL_DEVELOPMENT.md) | Set up and run the project on one computer: settings, ports, database, checks |
| [development/REPOSITORY_MAP.md](development/REPOSITORY_MAP.md) | Which folder holds what |
| [development/TROUBLESHOOTING.md](development/TROUBLESHOOTING.md) | Start-up, port, Prisma and admin account problems |
| [development/KNOWN_ISSUES.md](development/KNOWN_ISSUES.md) | Limits that are still true today |
| [deployment/GO_LIVE.md](deployment/GO_LIVE.md) | Putting the site, the API and the database online, step by step, with every variable and how to go back |
| [development/EMAIL_PROVIDER_SETUP.md](development/EMAIL_PROVIDER_SETUP.md) | Email codes: local outbox and the sending service (phase 2) |
| [development/GOOGLE_OAUTH_SETUP.md](development/GOOGLE_OAUTH_SETUP.md) | Google sign-in keys (phase 2) |

Instructions for coding agents are outside this folder: `CLAUDE.md` and `AGENTS.md` at the root, and one `CLAUDE.md` each in `apps/web`, `apps/api` and `database`.


## Old documents

Old audits, phase reports, architecture v1 and the KMI-30 Alpha documents were removed from the repository on 2026-12-31. They stay in the git history. They describe the project as it was on their date: do not use them as current fact.

## Rules for documents

- One plan only. Put status and next steps in the build plan, not in a new file.
- When a document stops being true, correct it or delete it. Do not leave it beside current ones.
- This repository is public: no keys, no passwords, no real prices, and no description of an open security problem.
