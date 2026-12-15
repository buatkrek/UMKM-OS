# UMKM OS — Product Blueprint

Planning documents for UMKM OS, a mobile-first business operating system for Indonesian culinary UMKM.

**Status:** The blueprint (files 01–11) was written before the build. A working v0.1 now exists in `apps/backend`; see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for what is actually built and tested.
**Date:** December 2026
**Repository:** `buatkrek/UMKM-OS`

## Labels used in these documents

- **[C]** — Confirmed requirement from the product brief.
- **[A]** — Assumption or recommendation to validate. Do not treat as fact.

## Documents

| File | Topic |
|---|---|
| [01-product-overview.md](01-product-overview.md) | Executive overview, vision and mission, problem statement |
| [02-market-personas-jtbd.md](02-market-personas-jtbd.md) | Target market, user personas, jobs-to-be-done |
| [03-uvp-and-feature-prioritization.md](03-uvp-and-feature-prioritization.md) | Unique value proposition analysis, feature matrix, MVP scope |
| [04-functional-requirements.md](04-functional-requirements.md) | Detailed functional requirements for the MVP and early phases |
| [05-ux-architecture.md](05-ux-architecture.md) | Information architecture, navigation map, user journeys, screen specifications, design system direction |
| [06-data-model.md](06-data-model.md) | Database entities, fields, and relationships |
| [07-technical-architecture.md](07-technical-architecture.md) | Technical architecture, AI integration strategy, offline-first strategy |
| [08-monetization.md](08-monetization.md) | Pricing plans, revenue streams by phase, trust rules |
| [09-metrics-and-validation.md](09-metrics-and-validation.md) | Success metrics and product validation strategy |
| [10-roadmap-and-milestones.md](10-roadmap-and-milestones.md) | Product roadmap, development milestones, final implementation sequence |
| [11-risks.md](11-risks.md) | Risk assessment and mitigations |

## Reading order

For a new team member: 01 → 02 → 03 → 10 → 05 → 06 → 07.
For implementation planning: 03 → 04 → 06 → 07 → 10.

## Build and delivery documents (v0.1)

| Folder / file | Contents |
|---|---|
| [phase-1/README.md](phase-1/README.md) | Phase 1 research kit: interviews, diary study, teardown, prototype test, pricing test |
| [PRODUCT/](PRODUCT/PRODUCT_VISION.md) | Vision, discovery, personas, UVP, competitors, priorities, decisions, roadmap, risks, business model, journeys |
| [TECHNICAL/](TECHNICAL/TECH_STACK.md) | Stack, architecture, database, API spec, structure, technical decisions, dependencies, versions |
| [SECURITY/](SECURITY/FILE_SAFETY_POLICY.md) | File safety policy, security overview, threat model, secure config, privacy, incident response, backup, checklist |
| [GETTING_STARTED.md](GETTING_STARTED.md) | Install and run steps |
| [CODEBASE_GUIDE.md](CODEBASE_GUIDE.md) | Where the code lives and how the flows work |
| [API_GUIDE.md](API_GUIDE.md) | Endpoint examples |
| [DATABASE_GUIDE.md](DATABASE_GUIDE.md) | Schema, migrations, seed, backup |
| [VERSIONS_AND_DEPENDENCIES.md](VERSIONS_AND_DEPENDENCIES.md) | Exact versions used |
| [SECURITY_GUIDE.md](SECURITY_GUIDE.md) | Security operations for developers |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Dev now; staging/production steps still needed |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Common errors and fixes |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Feature status with tests |
| [PROJECT_DECISION_LOG.md](PROJECT_DECISION_LOG.md) | Decision history |
