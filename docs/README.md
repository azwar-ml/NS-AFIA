# NS-AFIA documents

Start with the [build plan](BUILD_PLAN.md). It is the only plan and it wins when documents disagree.

## Current documents

| Document | Use it for |
| --- | --- |
| [BUILD_PLAN.md](BUILD_PLAN.md) | What is done, what is next, the owner's decisions, and what each phase needs from the owner |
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
| [development/EMAIL_PROVIDER_SETUP.md](development/EMAIL_PROVIDER_SETUP.md) | Email codes: local outbox and the sending service (phase 2) |
| [development/GOOGLE_OAUTH_SETUP.md](development/GOOGLE_OAUTH_SETUP.md) | Google sign-in keys (phase 2) |

Instructions for coding agents are outside this folder: `CLAUDE.md` and `AGENTS.md` at the root, and one `CLAUDE.md` each in `apps/web`, `apps/api`, `database` and `services`.

`development/MyTXT.txt` holds the owner's early notes. It is not a current document.

## Archive

Old documents are in [archive/](archive/README.md). They describe the project as it was on their date. Do not use them as current fact.

| Folder | Holds |
| --- | --- |
| [archive/audit/](archive/audit/) | The discovery audit of 2026-12-27 and the Phase 00 repository audit (`phase-00/`) |
| [archive/architecture/](archive/architecture/) | Architecture v1, the long master architecture, and two early backend summaries |
| [archive/development/](archive/development/) | Phase 01B, 01C and 02A reports, the old development log, and KMI-30 Alpha status reports |
| [archive/api/](archive/api/) | The KMI-30 Alpha API reference |

## Rules for documents

- One plan only. Put status and next steps in the build plan, not in a new file.
- When a document stops being true, move it to the archive. Do not leave it beside current ones.
- This repository is public: no keys, no passwords, no real prices, and no description of an open security problem.
