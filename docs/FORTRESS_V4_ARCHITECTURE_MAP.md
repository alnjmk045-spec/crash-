# FORTRESS V4.0 — Architecture Map

This document records the observed application boundaries before structural changes. It is an orientation and safety map, not a claim that every module has been audited line by line.

## 1. Runtime composition

### Root application
- `src/app/layout.tsx` is the App Router root layout.
- It loads `globals.css` and then `v4.css`, resolves Arabic/English language and RTL/LTR direction, resolves the web/Play app variant, reads the maintenance setting, and composes the shared `Shell`.
- The root layout also mounts the existing accessibility boot, splash, update/install prompts (web variant), UGC terms gate (Play variant), and AdSense script.
- Because this file affects nearly every route, avoid opportunistic edits here. Any future change needs a focused test and a route/visual review.

### Shared application shell
- `src/components/Shell.tsx` is the shared navigation/application shell.
- `src/components/AppVariantProvider.tsx` and `src/lib/app-variant.ts` carry the web/Play variant boundary.
- `src/lib/i18n.ts` owns language/direction helpers.
- The shared shell and global styles are high-blast-radius surfaces; preserve current route visibility, navigation permissions, and app-variant restrictions.

### Administration
- `src/app/admin/layout.tsx` is a client-side admin gate and navigation shell.
- It loads the current user from `/api/auth/me`, checks staff/admin/root eligibility, requires 2FA, enforces active shift windows, and filters navigation items against the permissions returned by the server.
- Admin navigation definitions live in `src/components/admin/nav`.
- Server-side API authorization remains the security boundary. Client-side navigation filtering is not a substitute for API permission checks.
- Keep admin UI changes separate from authorization, staff scheduling, or permission-model changes.

## 2. Existing V4 shared components

The following components already exist under `src/components/v4`; do not create parallel replacements without a demonstrated gap:
- `CommandPalette.tsx` — keyboard/search navigation surface.
- `EmptyState.tsx` — reusable empty state.
- `ErrorState.tsx` — reusable error/not-found presentation.
- `NotificationDrawer.tsx` — notification drawer backed by the existing notifications API.

The V4 visual token layer already exists in `src/app/v4.css`. The legacy base styles remain in `src/app/globals.css`; V4 styling is loaded after them. A redesign should consolidate usage gradually, not delete the legacy layer wholesale.

## 3. Main application domains

Observed route groups include:
- Member-facing routes under `src/app` (accounts, videos, games, community, offers, rewards, partners and support).
- Administrative routes under `src/app/admin`, including users, staff, security, media, ads, CMS, translations, diagnostics, experiments, Oracle, reports, integrations, and operational screens.
- API handlers distributed through App Router `api` route segments.
- Domain logic and service modules under `src/lib`, with existing subdomains for games, casino/club, Oracle, partners, providers, staff, command and formatting.
- Shared UI under `src/components`, with domain-specific subfolders for account, admin, casino, club, community, games, offers, Oracle, promotions, skill, sports and staff.

The repository inventory at the audit baseline recorded 228 page routes, 319 API route handlers, 88 admin page routes, 89 admin API handlers, and 149 test files. These are inventory counts, not a statement that every route has passed current end-to-end verification.

## 4. Existing V4/operations modules to preserve

The current tree already contains route and library areas for CMS, translations, experiments, diagnostics, Oracle, command/operations, and related admin surfaces. Treat these as existing product capabilities. The refactor must first identify and reuse their current contracts rather than rebuilding similarly named modules.

## 5. Protected boundaries

The following are not part of this foundation pass:
- Prisma schema, migrations, production database access, and production data.
- Wallets, balances, ledger entries, deposits, withdrawals, payouts, payment processing, or other financial mutation flows.
- Authentication/session semantics, RBAC policy, staff permissions, shift enforcement, and server-side authorization.
- Game outcome logic, provider integrations, and existing product feature behavior.
- `vercel.json`, deployment settings, secrets, and environment configuration.

Changes in these areas require a separately scoped review and explicit approval. Never use production credentials or production data for local tests.

## 6. Refactor sequence

1. **Foundation (current PR):** align project identity, document architecture boundaries, and add a regression guard for package metadata.
2. **Component inventory:** identify duplicated UI patterns and existing V4 components; record proposed reuse before introducing new primitives.
3. **Isolated UI primitives:** add only missing, accessible, RTL/LTR-safe components in new files; test them independently.
4. **One route family at a time:** migrate a small set of pages to shared primitives without changing data contracts or permissions.
5. **Admin experience:** improve presentation and information hierarchy without changing server-side authorization or staff workflow semantics.
6. **Verification:** run targeted tests, full unit suite, typecheck and production build in a safe environment; review visual behavior in Arabic and English, mobile and desktop.
7. **Handoff:** publish a review-ready PR with exact validation results and known limitations. No merge or production deployment is performed by this work.

## 7. Definition of done

A phase is not complete merely because files were edited. It is complete only when:
- Existing routes and capabilities remain available.
- No protected boundary was changed without approval.
- Tests cover the changed behavior and pass in a controlled environment.
- TypeScript and production build results are recorded.
- Arabic/English direction, keyboard navigation, responsive layouts, loading/empty/error states are checked where applicable.
- The PR explains changed files, risk, validation, and any follow-up work.
