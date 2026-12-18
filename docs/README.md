# FORTRESS — documentation index

Every document below describes code that exists in this repository. Where a feature is gated
behind an environment flag, the document names the flag.

## Platform

- [`FORTRESS_V4_REFACTOR_AUDIT.md`](FORTRESS_V4_REFACTOR_AUDIT.md) — current architecture inventory, refactor phases, protected areas, and verification rules.
- [`FORTRESS_V4_ARCHITECTURE_MAP.md`](FORTRESS_V4_ARCHITECTURE_MAP.md) — observed runtime composition, existing V4 components, domain boundaries, and definition of done.

| Document | What it covers |
| --- | --- |
| [`API.md`](API.md) | Every HTTP endpoint, error code, and permission |
| [`SECURITY.md`](SECURITY.md) | Auth, sessions, RBAC, rate limits, and what is switched off |
| [`DEPLOY.md`](DEPLOY.md) | Install, database, Vercel deploy, and rollback |
| [`ADMIN_2FA.md`](ADMIN_2FA.md) | TOTP enrolment and enforcement for staff accounts |

## FORTRESS CLUB (casino)

| Document | What it covers |
| --- | --- |
| [`CLUB.md`](CLUB.md) | The isolated casino system: identity layers, agents, wallets |
| [`CLUB_GAMES.md`](CLUB_GAMES.md) | The 16 original games, RTP, and the provably-fair proof |
| [`CLUB_COMPLIANCE.md`](CLUB_COMPLIANCE.md) | Responsible play, KYC, geo-routing, live-mode interlock |
| [`CLUB_PROVIDERS.md`](CLUB_PROVIDERS.md) | Third-party provider evaluation and integration contract |

## Growth and monetisation

| Document | What it covers |
| --- | --- |
| [`ADSENSE_SETUP.md`](ADSENSE_SETUP.md) | Web AdSense units and consent |
| [`ADSTERRA_SETUP.md`](ADSTERRA_SETUP.md) | Adsterra direct-sold placements |
| [`MOBILE_ADMOB.md`](MOBILE_ADMOB.md) | Android app, AdMob, and Play Store readiness |
| [`AUTOPILOT.md`](AUTOPILOT.md) | The automated publishing engine |

## Mobile

| Document | What it covers |
| --- | --- |
| [`../mobile/README.md`](../mobile/README.md) | Android project layout, build, signing, configuration |
