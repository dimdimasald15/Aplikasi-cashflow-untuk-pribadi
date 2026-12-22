# Aplikasi cashflow untuk pribadi - AI Agent Instructions

> Project Idea: Aplikasi cashflow untuk pribadi
> Tech Stack: Next.js, HTML + Tailwind statis, Firebase

## Project Knowledge Index (LOAD ON-DEMAND)
Do NOT read all files at once. Read specific documents only when needed for the active task:
- **Product Requirements & Business Logic**: Read `docs/prd.md` when planning features, checking user flows, or verifying business rules.
- **System Architecture & Feature Graph**: Read `docs/feature-map.md` when navigating modules, database entities, and integrations.
- **Architecture Guidelines & Conventions**: Read `docs/architecture.md` before writing code to follow stack conventions and styling rules.
- **Visual Design**: Read `DESIGN.md` for the Arus Tenang design system. Record every appearance/UI change in `DESIGN.md` (the single source of truth for visuals); do not maintain a parallel design document.
- **Deployment & Environment**: Read `docs/deployment.md` when changing environment variables, hosting, healthchecks, CORS, or post-deploy verification.

## Active Agent Skills
Skills provide specialized procedures. Load the corresponding `SKILL.md` only when working on a matching task:
- **Backend Go Standards** (`backend-go`): Production-grade Go patterns, HTTP standard library routing, context propagation, and error handling.
  Reference: `.agents/skills/backend-go/SKILL.md`

## General Development Rules
1. Verify existing implementations before creating new modules.
2. Maintain clean error handling and boundary validation.
3. Keep code concise, self-explanatory, and avoid speculative scaffolding.
4. Keep docs in sync with shipped behavior in the same change: visuals in `DESIGN.md`, feature behavior in `docs/prd.md`, technical/API details in `docs/architecture.md` and `docs/feature-map.md`, and env/deploy/checklist changes in `docs/deployment.md`.
