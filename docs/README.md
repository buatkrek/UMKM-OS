# UMKM OS — Documentation Index

Planning and delivery documents for UMKM OS, a mobile-first business operating system for Indonesian culinary UMKM.

**Status:** v0.3.0 (2026-12-17, session 6: Excel export, demo environment, Google sign-in, audit/backup). The project is split into `backend/` (API) and `frontend/` (SPA). The product blueprint (files 01–11) was written before the build and is kept unchanged as the original plan; see [DEVELOPMENT/IMPLEMENTATION_STATUS.md](DEVELOPMENT/IMPLEMENTATION_STATUS.md) and [DEVELOPMENT/FEATURE_AUDIT.md](DEVELOPMENT/FEATURE_AUDIT.md) for what is actually built, tested, and still missing.
**Repository:** `buatkrek/UMKM-OS` · **Working branch:** `development/umkm-os-build`

## Session 6 feature docs (v0.3.0)

| File | Topic |
|---|---|
| [FEATURES/ANALYTICS_EXCEL_EXPORT.md](FEATURES/ANALYTICS_EXCEL_EXPORT.md) | Analytics Excel export: UI, API, workbook sheets, formatting, financial rules, tests |
| [FEATURES/DEMO_ENVIRONMENT.md](FEATURES/DEMO_ENVIRONMENT.md) | Demo business "Kedai Rasa Nusantara": access, data coverage, integrity, seeding, reset, Copilot examples |
| [FEATURES/GOOGLE_SIGN_IN.md](FEATURES/GOOGLE_SIGN_IN.md) | Google Sign-In / Sign-Up architecture, Google Cloud setup, env variables, linking cases, error codes, verification status |
| [FEATURES/AUDIT_LOG_AND_BACKUP.md](FEATURES/AUDIT_LOG_AND_BACKUP.md) | Audit log, RBAC matrix, backup/restore scripts, notification evaluation, onboarding checklist |

## Session 5 audit and development docs (v0.2.1)

| File | Topic |
|---|---|
| [DEVELOPMENT/FEATURE_AUDIT.md](DEVELOPMENT/FEATURE_AUDIT.md) | Every page, button, form, and setting classified; bugs fixed; gaps and required work |
| [DEVELOPMENT/IMPLEMENTATION_STATUS.md](DEVELOPMENT/IMPLEMENTATION_STATUS.md) | Status per feature with test evidence |
| [DEVELOPMENT/DEVELOPMENT_LOG.md](DEVELOPMENT/DEVELOPMENT_LOG.md) | Session 5 change record: files, fixes, tests, results, limits |
| [DEVELOPMENT/DECISION_LOG.md](DEVELOPMENT/DECISION_LOG.md) | Decisions D-034 … D-043 |
| [DEVELOPMENT/KNOWN_ISSUES.md](DEVELOPMENT/KNOWN_ISSUES.md) | Open limitations and demo-data notes |
| [TECHNICAL/DESIGN_SYSTEM.md](TECHNICAL/DESIGN_SYSTEM.md) | Tokens, typography, components, charts, navigation, desktop layout, assets |
| [TECHNICAL/FRONTEND_GUIDE.md](TECHNICAL/FRONTEND_GUIDE.md) | Current frontend module map and rules |
| [TECHNICAL/BACKEND_GUIDE.md](TECHNICAL/BACKEND_GUIDE.md) | Current backend layers, conventions, tests |
| [TECHNICAL/PROJECT_STRUCTURE.md](TECHNICAL/PROJECT_STRUCTURE.md) | Quick folder map (current) |
| [FEATURES/USER_SETTINGS_GUIDE.md](FEATURES/USER_SETTINGS_GUIDE.md) | Settings behavior as verified in session 5 |
| [SECURITY/SECURITY_GUIDE.md](SECURITY/SECURITY_GUIDE.md) | Current security practices and checks |
| [screenshots/audit/](screenshots/audit/) | Before-and-after screenshots (mobile, desktop, dark, EN, 320 px) |

## Start here (delivery guides, current for v0.2)

| File | Topic |
|---|---|
| [README (root)](../README.md) | Overview, features, quick start, screenshots |
| [GETTING_STARTED.md](GETTING_STARTED.md) | Install and run locally, tests |
| [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) | Folder layout of backend/ and frontend/ |
| [FRONTEND_GUIDE.md](FRONTEND_GUIDE.md) | Frontend modules, routing, state, theme, charts, tests |
| [BACKEND_GUIDE.md](BACKEND_GUIDE.md) | Backend layers, config, services, conventions, tests |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | HTTP API reference including analytics, profile, settings, sessions |
| [DATABASE_GUIDE.md](DATABASE_GUIDE.md) | SQLite, migrations v1 + v2, seed, queries, backup |
| [FINANCIAL_ANALYTICS.md](FINANCIAL_ANALYTICS.md) | Formulas, period fairness rules, response shape, insights |
| [USER_SETTINGS_GUIDE.md](USER_SETTINGS_GUIDE.md) | Profile, appearance, language, business preferences, security |
| [INTERNATIONALIZATION_GUIDE.md](INTERNATIONALIZATION_GUIDE.md) | id/en dictionaries, codes+params insights, adding a language |
| [SECURITY_GUIDE.md](SECURITY_GUIDE.md) | Security operations for developers |
| [VERSIONS_AND_DEPENDENCIES.md](VERSIONS_AND_DEPENDENCIES.md) | Exact versions used |
| [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) | Dev now; staging/production steps still needed |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Common errors and fixes |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Feature status with tests |
| [PROJECT_DECISION_LOG.md](PROJECT_DECISION_LOG.md) | Decision history |
| [CHANGELOG.md](../CHANGELOG.md) | Version history |
| [screenshots/](screenshots/) | PNG screenshots of the app (mobile 390 px, light/dark, ID/EN) |
| [archive/](archive/README.md) | Replaced v0.1 files (old client, superseded guides) |

## Product blueprint (original plan, kept)

| File | Topic |
|---|---|
| [01-product-overview.md](01-product-overview.md) | Executive overview, vision and mission, problem statement |
| [02-market-personas-jtbd.md](02-market-personas-jtbd.md) | Target market, user personas, jobs-to-be-done |
| [03-uvp-and-feature-prioritization.md](03-uvp-and-feature-prioritization.md) | Unique value proposition analysis, feature matrix, MVP scope |
| [04-functional-requirements.md](04-functional-requirements.md) | Detailed functional requirements |
| [05-ux-architecture.md](05-ux-architecture.md) | Information architecture, flows, screen specs |
| [06-data-model.md](06-data-model.md) | Entities, fields, relationships |
| [07-technical-architecture.md](07-technical-architecture.md) | Technical architecture, AI strategy, offline-first |
| [08-monetization.md](08-monetization.md) | Pricing plans, revenue streams |
| [09-metrics-and-validation.md](09-metrics-and-validation.md) | Success metrics and validation |
| [10-roadmap-and-milestones.md](10-roadmap-and-milestones.md) | Roadmap and milestones |
| [11-risks.md](11-risks.md) | Risks and mitigations |

Reading order for a new team member: 01 → 02 → 03 → 10 → 05 → 06 → 07.

## Reference folders

| Folder | Contents |
|---|---|
| [phase-1/](phase-1/README.md) | Phase 1 research kit: interviews, diary study, teardown, prototype test, pricing test |
| [PRODUCT/](PRODUCT/PRODUCT_VISION.md) | Vision, discovery, personas, UVP, competitors, priorities, decisions, roadmap, risks, model, journeys |
| [TECHNICAL/](TECHNICAL/TECH_STACK.md) | Stack, architecture, database design, API spec, technical decisions (written for the v0.1 layout; where they differ, the v0.2 guides above win) |
| [SECURITY/](SECURITY/FILE_SAFETY_POLICY.md) | File safety policy, security overview, threat model, secure config, privacy, incident response, backup, checklist |
| [archive/](archive/README.md) | Superseded files kept for history: `frontend-app-v0.1.js`, `API_GUIDE.md`, `CODEBASE_GUIDE.md`, `DEPLOYMENT.md` |

## Labels used in the blueprint

- **[C]** — Confirmed requirement from the product brief.
- **[A]** — Assumption or recommendation to validate. Do not treat as fact.
