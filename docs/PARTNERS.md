# Partner & agent network (V4.0 spec) — decisions and phases

The spec asks for an affiliate program, a multi-level agent network, payment
agents, a commission engine, an admin section, staff permissions and reporting.
This file records what was already in the codebase when the work started, the
three decisions that gate the build, and what each phase adds.

## What already existed (not rebuilt)

- `Partner`, `PartnerClick`, `CommissionEntry` (migration `20270102000000_money_store_partners`),
  with a self-referential `parentId` tree and `DIRECTOR` / `MANAGER` / `AGENT` levels.
- `src/lib/partners.ts`: application, approval, click recording, signup attribution,
  three-level points commission (10% / 3% / 1%) with a monthly cap, dedupe keys,
  approval and reversal.
- Routes: `/api/partner`, `/api/r/[code]`, `/api/admin/partners`, `/api/admin/commissions`,
  `/api/cron/commissions`. Pages: `/partner`, `/admin/partners`.
- The referral engine (`src/lib/referral.ts`) does the actual signup attribution.

The spec's "review the project first and do not rebuild what exists" therefore
applies here: the network is extended, not replaced.

## Decisions (autonomy granted 2026-12-07 01:11)

1. **Partners and agents live on the platform `User`, not `ClubAccount`.**
   Referrals, points, RBAC, audit and the staff departments are all on `User`.
   `ClubAccount` has no `userId`, so a partner there would be a second identity
   with no path to signups or active users, which is the number the spec asks
   for.
2. **Commission is points inside the existing economy, not EGP.**
   The points engine already has redemption, the 5,000-point floor and the
   dual-approval payout run, so new commissions inherit an audited rail. EGP
   would create a second real-money rail beside the club agent one, and that is
   the money path this work stays out of.
3. **Current club agents stay exactly as they are**: no levels, no migration to
   points. Migrating them touches `club/wallet` and `agent/payouts`, which are
   off-limits, and the spec itself says not to rebuild what exists. The new
   network is additive and starts empty.

### One door to going live

A partner account becomes ACTIVE in exactly two places, and both check the
agreement: `activatePartner` (the desk's تفعيل button) and `decideApplication`
(application approval). Approval refuses an application with no recorded terms
version instead of hashing today's terms into a row the applicant never signed.
`setPartnerStatus` is gone; `suspendPartner` can only suspend.

Section 4 of the spec (payment agents for deposits and withdrawals) is refused
and not planned: no cash agents, nothing on the withdrawal code, no real-money
conversion.

## Phases

1. **Foundation** (done): five-level hierarchy enum, `REJECTED` partner status,
   `PartnerApplication` and `PartnerAgreement` tables, ten partner permission
   keys with implications, `PARTNERS_ENABLED` kill switch and
   `PARTNER_AGENTS_ENABLED` gate, `src/lib/partner/foundation.ts` with the level
   ranks, creation rules, application transitions and agreement fingerprint.
2. **Partner accounts**: application form, agreement acceptance, admin review
   queue on the new tables.
3. **Links and tracking**: custom invite codes and daily/weekly/monthly stats on
   top of `PartnerClick`.
4. **Commission engine**: configurable rules per partner, accrual log UI,
   disputes and reversals on `CommissionEntry`.
5. **Agent hierarchy** (done): `src/lib/partner/level-permissions.ts` holds the
   per-level powers as data (no level may approve a partner or move points),
   `src/lib/partner/agents.ts` holds depth, tree, creation and suspension.
   `/api/partner/agents` creates a sub-agent and suspends or reactivates a
   direct child; the partner page shows the tree and the creation form. A
   sub-agent is written as APPLIED and never approved by being created: they
   must accept the agreement on their own page (`POST /api/partner`
   `action=acceptAgreement`), and `approvePartner` refuses a partner created
   beneath someone until that signature exists. `PARTNERS_AGENTS_ENABLED` is
   now on unless set to `0`, matching `PARTNERS_ENABLED`.
6. **Dashboards** (done): the partner page gains a dues card (مستحق / مدفوع / ملغي)
   and a thread with the desk; `src/lib/partner/messages.ts` holds the thread,
   the send paths and the read marks, `/api/partner/messages` serves the partner
   side and `/api/admin/partners/messages` the desk side, with a الرسائل tab in
   the admin partners page. The network tree from phase 5 is the console's
   network view. Per-child numbers (clicks, signups, points per child) are not
   in this phase.
7. **Admin sections, reports, API**: new nav group, four staff departments,
   CSV/Excel/PDF export, hashed API keys with scopes, signed webhooks.
8. **Dues and settlements**: payout requests inside the points economy, periodic
   settlement with dual approval, exportable settlement report, fake-referral
   detection.
