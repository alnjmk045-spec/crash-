# FORTRESS V4.0 — Architecture Audit & Refactor Plan

**Audit baseline:** `main` at `b57d303946b5be9a1069288a1e6f0cc5fb345628` (2026-12-12)  
**Working branch:** `refactor/fortress-v4-foundation`  
**Status:** Initial repository inventory only. No application code, schema, migrations, production data, or deployment configuration changed.

## 1. Current technical baseline

- Next.js 14 App Router, React 18, TypeScript 5.6 (strict mode).
- Prisma 5.22 with PostgreSQL.
- Vitest test suite; 149 tracked `*.test.ts` files at the audit baseline.
- Repository tree: 2,286 tracked entries.
- Application inventory: 228 `page.tsx` route pages, 319 API route handlers, 88 admin page routes, and 89 admin API route handlers.
- The Prisma schema is substantial (about 134 KB); it must be treated as a compatibility boundary, not rewritten casually.
- The root shell and global style sheets are substantial shared surfaces. Changes there need visual and route-level regression coverage.

## 2. First findings to resolve

1. **Version identity is inconsistent.** The root package metadata and README still identify the project as FORTRESS V3, while the application metadata and V4 stylesheet identify V4.0.
2. **The application is broad, not a starter project.** It already contains extensive user, staff, admin, games, media, rewards, partner, support, automation, and API surfaces. The refactor must preserve these capabilities.
3. **Shared UI has high change impact.** The root layout, global styles, and main shell affect many routes. They should be improved through small, testable steps rather than replaced in one pass.
4. **The database surface is high risk.** Schema and migration changes require a separate review and must not be bundled into visual or folder-organization work.
5. **Documentation needs a consistency pass.** README, deployment notes, architecture notes, package metadata, and actual feature flags should describe the same current product state.

These are inventory findings, not a claim that every feature has been functionally or visually tested.

## 3. Refactor principles

- Preserve existing user-visible features and working routes; no destructive rewrite or demo replacement.
- Keep FORTRESS as a private, single-platform system. Do not add resale, licensing, white-label, or multi-tenant product packaging.
- Keep the black-and-gold premium visual identity and Arabic RTL / English LTR support.
- Prefer modular boundaries and shared components over giant page files or duplicated patterns.
- Keep authorization checks server-side and retain least-privilege RBAC and audit trails.
- Keep secrets in environment configuration; never commit credentials.
- Do not touch `vercel.json` or trigger a deployment as part of this work.
- Do not access production data or production database credentials.
- Financial ledgers, balances, transactions, deposits, withdrawals, payouts, and real-money wagering are explicitly out of scope for this refactor.
- Every meaningful change belongs on a working branch and must be reviewed through a Pull Request. Nothing is merged to `main` without the owner's review.

## 4. Protected areas

The following existing areas are read-only during the initial foundation pass: main user pages, games, staff, admin, Oracle, user account, and security. They may be inspected to understand dependencies, but no files in those areas are to be edited without a separate review and explicit scope.

## 5. Proposed sequence

### Phase A — Baseline and architecture map
- Record route, API, component, library, test, and migration inventories.
- Map the root layout, navigation shell, authentication, authorization, feature flags, and service boundaries.
- Identify duplicate utilities, oversized modules, dead code candidates, and inconsistent naming.
- Establish a baseline for typecheck, unit tests, and production build where the available environment permits.

### Phase B — Safe foundation
- Align version metadata and documentation without changing runtime behavior.
- Define design tokens and documented UI conventions.
- Add or improve shared primitives only in newly scoped, non-protected files.
- Add focused tests for each new shared primitive.

### Phase C — Incremental modularization
- Extract cohesive utilities and components behind compatibility-preserving interfaces.
- Refactor one bounded area at a time; avoid mass file moves that break imports, routes, or deployments.
- Keep existing API contracts stable unless a separately reviewed migration is approved.

### Phase D — Quality and verification
- Run focused tests after each change, then the full test suite and TypeScript checks.
- Run a production build when dependencies and environment permit.
- Review route coverage, RTL/LTR behavior, accessibility, responsive layouts, authorization, and error states.
- Report checks that could not be run; never describe an unrun check as passing.

### Phase E — Review handoff
- Open a draft Pull Request with a concise change log, affected paths, test results, and known limitations.
- Do not merge or deploy. The owner reviews and decides what proceeds.

## 6. Immediate next work

Complete the detailed dependency map and establish the executable baseline before editing shared runtime files. The first code changes should be small, reversible, and outside the protected areas. No database migration or financial-system change is part of the foundation pass.
