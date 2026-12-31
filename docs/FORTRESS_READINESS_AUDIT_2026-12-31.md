# FORTRESS readiness audit — 2026-12-31

## Scope

This audit is based on source inspection of the repository's `main` branch and the `feat/fortress-platform-hub` changes. It is not a production penetration test, browser QA run, database reconciliation, or provider certification.

## Verified from source

- The sports module is explicitly demo-only. `src/lib/sports.ts` states that stakes use DEMO credits and that there is no cash path, deposit, withdrawal, or real-money settlement.
- Sports is disabled by default unless `NEXT_PUBLIC_SPORTS_ENABLED=1`. The sports API returns fixture rows from the local database; no external live sports feed was identified in the inspected route/library.
- Casino play uses a separate entertainment-chip balance and ledger. `src/lib/chips.ts` documents the isolation rules, and `tests/casino-wall.test.ts` guards against bridging chips into points, earnings, wallet, or redeemable payouts.
- The crash game has server-side round state, a shared server clock, a server-side cash-out endpoint, rate limits, and tests covering nonce progression, hidden crash point, and read-only status checks.
- The game catalogue API exposes game metadata. Its existence alone does not establish that every listed game has a complete, tested end-to-end implementation.
- The repository has a Vitest suite and a smoke script. The package scripts expose lint, test, and build commands.

## Changes in this branch

- Added the FORTRESS hub page at `/hub`, using existing destinations and feature availability.
- Corrected the hub's messaging label and account destination.
- Hardened shared crash-round secret handling: production now requires a dedicated `CRASH_ROUND_SECRET` of at least 32 characters; it no longer reuses the authentication/session secret, and the predictable local fallback is retained only outside production.
- Added focused tests for the production crash-secret requirement.

## Blockers to calling the platform fully live

1. **Sports data:** no trusted live fixtures/results provider was verified. Enabling the sports flag without a provider and operational settlement process would expose a demo/local-data experience, not a production sportsbook.
2. **Real-money gambling:** the current casino and sports paths are play-money/demo systems. This branch does not convert them into cash wagering, payment, withdrawal, or redeemable-value flows. Those require a properly licensed provider, jurisdiction-specific legal/compliance review, KYC/age controls, responsible-gambling safeguards, fraud controls, reconciliation, and independent security review.
3. **Third-party game content:** provider licensing and production integrations must be verified game by game. Do not present mock catalog entries as connected provider games.
4. **Operational verification:** lint, TypeScript, unit tests, production build, browser/mobile QA, database backup/restore, and deployment health still need to run against a controlled staging environment. No such test results are claimed in this audit.
5. **Release:** no merge to `main`, production migration, or production deployment is performed by this branch.

## Release acceptance checklist

- [ ] Confirm CI passes: lint, TypeScript, unit tests, production build.
- [ ] Run end-to-end tests for registration/login, profile, messages, video upload/playback, support, game sessions, crash lifecycle, and admin permissions.
- [ ] Verify all visible links resolve and all disabled/unavailable features remain hidden.
- [ ] Verify secrets are set in the deployment environment and no production secret is present in source.
- [ ] Test responsive layouts and accessibility on real mobile browsers.
- [ ] Validate sports data source, freshness, event status transitions, and result settlement before enabling sports.
- [ ] Complete provider/legal/compliance and independent security review before any real-money functionality.
- [ ] Confirm backups and a tested rollback plan before any production schema or deployment change.

## Conclusion

The repository contains substantial working application code and automated tests, but the source evidence does **not** support a claim that every feature is production-live or equivalent to a licensed sportsbook/casino. The safe release path is to verify the existing play-money product in staging, connect only genuine supported providers, and keep unavailable or unverified capabilities disabled.
