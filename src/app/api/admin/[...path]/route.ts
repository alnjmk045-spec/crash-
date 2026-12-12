import { prisma } from '@/lib/db';
import { MEMBER_PAYOUT_WHERE, NON_MEMBER_PAYOUTS } from '@/lib/payouts';
import { expirePromotions } from '@/lib/promotions';
import { topUpConfig, decideTopUpRequest, expireStaleTopUps } from '@/lib/topups';
import { decideExternalOrder, externalProviderConfigured } from '@/lib/external-promotions';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { permissionsFor, requirePermission, hasPermission, DEPARTMENTS, PERMISSIONS, dualApprovalOk, isRootActor } from '@/lib/rbac';
import { createBalanceRequest } from '@/lib/balance-requests';
import { audit } from '@/lib/audit';
import { notify } from '@/lib/notify';
import { loadAiConfig } from '@/lib/aiConfig';
import { pushConfigured } from '@/lib/push';
import { transitionEarning, canTransition, isPayoutsEnabled, consumePayable } from '@/lib/earnings';
import { awardPoints, POINTS_RULES, POINTS_PER_EGP } from '@/lib/points';
import { moderateVideo, resolveReport, setUserStatus, setUserVerified } from '@/lib/admin-ops';
import { announceVideo } from '@/lib/autopilot';
import { setSetting, DEFAULT_SETTINGS } from '@/lib/settings';
import { hashPassword } from '@/lib/auth';
import { staffCreateSchema } from '@/lib/validation';
import { z } from 'zod';
import { settleEvent } from '@/lib/sports';
import { applyEntry, ensureAccounts } from '@/lib/wallet';
import { demoProvider } from '@/lib/providers/demo';
import { syncProvider, logProvider } from '@/lib/providers/adapter';
import { VIP_TIERS } from '@/lib/levels';
import { overallStatus, describeProviderErrors, maskKey } from '@/lib/health';
import { lastAiError } from '@/lib/ai';
import { storageConfigured } from '@/lib/storage';
import { emailConfigured } from '@/lib/email';
import {
  FRAUD_THRESHOLDS,
  rankSignals,
  sharedIpSignal,
  viewFarmingSignal,
  pointsVelocitySignal,
  offerwallIpSignal,
  loginFailureSignal,
  summarizeSignals,
  type Signal
} from '@/lib/fraud-lab';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: { path: string[] } };

/* ------------------------------- READ ------------------------------- */
export async function GET(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const [resource, id] = params.path;
    const url = new URL(req.url);

    switch (resource) {
      case 'stats': {
        await requirePermission(actor, 'users.read');
        // Money is not part of users.read. Without the financial permission the
        // earnings figure is not queried and not returned at all, so it cannot
        // be read out of the payload by a staffer who has no right to it.
        const canEarnings = hasPermission({ ...actor, permissions: await permissionsFor(actor) }, 'earnings.read');
        // The real population — demo and seed rows excluded — is the owner's
        // number. It is counted only for the root actor, so a staffer never
        // receives it, not even in the payload.
        const root = isRootActor(actor);
        const [users, creators, videos, pendingReports, activeCampaigns, earnings, sessions, tickets, realUsers] = await Promise.all([
          prisma.user.count(),
          prisma.profile.count({ where: { isCreator: true } }),
          prisma.video.count({ where: { status: 'PUBLISHED' } }),
          prisma.report.count({ where: { status: 'OPEN' } }),
          prisma.campaign.count({ where: { status: 'ACTIVE' } }),
          canEarnings
            ? prisma.earningsLedger.groupBy({
                by: ['currency'],
                where: { status: { in: ['PENDING', 'VERIFIED', 'APPROVED', 'PAYABLE'] } },
                _sum: { amountCents: true }
              })
            : null,
          prisma.gameSession.count(),
          prisma.supportTicket.count({ where: { status: 'OPEN' } }),
          root ? prisma.user.count({ where: { seeded: false, status: { not: 'DELETED' } } }) : null
        ]);
        return ok({
          users,
          creators,
          videos,
          pendingReports,
          activeCampaigns,
          ...(canEarnings
            ? {
                pendingEarnings: (earnings ?? [])
                  .map((r) => ({ currency: r.currency, cents: r._sum.amountCents ?? 0 }))
                  .sort((x, y) => x.currency.localeCompare(y.currency))
              }
            : {}),
          gameSessions: sessions,
          openTickets: tickets,
          ...(root ? { realUsers: realUsers ?? 0 } : {})
        });
      }
      case 'users': {
        await requirePermission(actor, 'users.read');
        const q = (url.searchParams.get('q') || '').trim();
        const items = await prisma.user.findMany({
          where: q
            ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { username: { contains: q, mode: 'insensitive' } }] }
            : {},
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true, email: true, username: true, role: true, status: true, isRoot: true,
            verified: true, verifiedAt: true,
            pointsBalance: true, createdAt: true, lastLoginAt: true,
            profile: { select: { displayName: true, isCreator: true, country: true } },
            // Most recent connection, used to compare the declared country with
            // the one the account actually connects from.
            loginSessions: {
              orderBy: { lastSeenAt: 'desc' },
              take: 1,
              select: { ipMasked: true, country: true, lastSeenAt: true }
            },
            _count: { select: { videos: true, followsTo: true } }
          }
        });
        return ok({ items });
      }
      case 'videos': {
        await requirePermission(actor, 'videos.read');
        const status = url.searchParams.get('status');
        const [items, drafts] = await Promise.all([
          prisma.video.findMany({
            where: status ? { status: status as never } : { status: { not: 'DELETED' } },
            orderBy: { createdAt: 'desc' },
            take: 50,
            include: { author: { select: { username: true } } }
          }),
          // The review queue count belongs on every screen that lists videos,
          // so staff never have to filter to find out whether work is waiting.
          prisma.video.count({ where: { status: 'DRAFT' } })
        ]);
        return ok({ items, drafts });
      }
      case 'reports': {
        await requirePermission(actor, 'reports.read');
        const items = await prisma.report.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { reporter: { select: { username: true } }, video: { select: { caption: true, status: true } } }
        });
        return ok({ items });
      }
      case 'campaigns': {
        await requirePermission(actor, 'ads.read');
        const items = await prisma.campaign.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { advertiser: { select: { companyName: true, verified: true } }, owner: { select: { username: true } }, creatives: true }
        });
        return ok({ items });
      }
      case 'earnings': {
        await requirePermission(actor, 'earnings.read');
        const items = await prisma.earningsLedger.findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { user: { select: { username: true } }, campaign: { select: { name: true } } }
        });
        return ok({ items });
      }
      case 'money': {
        // One queue for every money decision that needs a person, so the owner
        // does not have to know which of eight screens is the real one. Each
        // row says which desk owns it; nothing is decided here.
        await requirePermission(actor, 'settings.read');
        const [payouts, balanceRequests, topups, commissions, orders] = await Promise.all([
          prisma.payout.findMany({
            where: { status: { in: ['REQUESTED', 'APPROVED', 'PROCESSING'] }, ...MEMBER_PAYOUT_WHERE },
            orderBy: { requestedAt: 'asc' },
            take: 50,
            include: { user: { select: { username: true } } }
          }),
          prisma.balanceRequest.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'asc' },
            take: 50
          }),
          prisma.topUpRequest.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'asc' },
            take: 50,
            include: { user: { select: { username: true } } }
          }),
          prisma.commissionEntry.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'asc' },
            take: 50,
            include: { partner: { select: { code: true } } }
          }),
          prisma.storeOrder.findMany({
            where: { status: 'REQUESTED' },
            orderBy: { createdAt: 'asc' },
            take: 50,
            include: { user: { select: { username: true } } }
          })
        ]);
        // A row that says who it is about, in the words the screen uses: a cuid
        // in the "who" column is not an answer to "whose money is this".
        const targetIds = [...new Set(balanceRequests.map((r) => r.targetUserId).filter(Boolean))];
        const targetNames = new Map(
          (targetIds.length
            ? await prisma.user.findMany({ where: { id: { in: targetIds } }, select: { id: true, username: true } })
            : []
          ).map((u) => [u.id, u.username])
        );
        const egp = (cents: number, currency: string) =>
          `${currency} ${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const PAYOUT_STATUS_AR: Record<string, string> = {
          REQUESTED: 'مطلوب',
          APPROVED: 'موافَق عليه',
          PROCESSING: 'بيتنفّذ'
        };
        const ORDER_STATUS_AR: Record<string, string> = {
          REQUESTED: 'مطلوب',
          PAID: 'مدفوع',
          DELIVERED: 'اتسلّم'
        };
        const BALANCE_KIND_AR: Record<string, string> = {
          POINTS: 'نقطة',
          CASH: 'كاش',
          REWARD: 'مكافأة'
        };
        const queues = [
          {
            key: 'payouts',
            label: 'طلبات صرف',
            desk: '/admin/payouts',
            count: payouts.length,
            rows: payouts.map((r) => ({
              id: r.id,
              who: r.user?.username ?? '',
              amount: egp(r.amountCents, r.currency),
              since: r.requestedAt,
              note: PAYOUT_STATUS_AR[r.status] ?? r.status
            }))
          },
          {
            key: 'balance-requests',
            label: 'طلبات رصيد',
            desk: '/admin/balance-requests',
            count: balanceRequests.length,
            rows: balanceRequests.map((r) => ({
              id: r.id,
              who: targetNames.get(r.targetUserId) ?? '',
              amount: r.kind === 'CASH' ? egp(r.amount, 'EGP') : `${r.amount.toLocaleString('en-US')} ${BALANCE_KIND_AR[r.kind] ?? r.kind}`,
              since: r.createdAt,
              note: r.note ?? ''
            }))
          },
          {
            key: 'topups',
            label: 'طلبات شحن',
            desk: '/admin/topups',
            count: topups.length,
            rows: topups.map((r) => ({
              id: r.id,
              who: r.user?.username ?? '',
              amount: egp(r.amountCents, r.currency),
              since: r.createdAt,
              note: `${r.points.toLocaleString('en-US')} نقطة`
            }))
          },
          {
            key: 'commissions',
            label: 'عمولات شركاء',
            desk: '/admin/partners',
            count: commissions.length,
            rows: commissions.map((r) => ({
              id: r.id,
              who: r.partner?.code ?? '',
              amount: `${r.amountPoints.toLocaleString('en-US')} نقطة`,
              since: r.createdAt,
              note: r.holdReason ? 'موقوفة للمراجعة' : `مستوى ${r.level}`
            }))
          },
          {
            key: 'orders',
            label: 'طلبات متجر',
            desk: '/admin/orders',
            count: orders.length,
            rows: orders.map((r) => ({
              id: r.id,
              who: r.user?.username ?? '',
              amount: egp(r.priceCents, 'EGP'),
              since: r.createdAt,
              note: ORDER_STATUS_AR[r.status] ?? r.status
            }))
          }
        ];
        return ok({ queues, total: queues.reduce((n, q) => n + q.count, 0) });
      }
      case 'payouts': {
        await requirePermission(actor, 'payouts.review');
        // The queue is only member requests. A record that no member filed stays
        // in the table (owner decision, 2026-12-08: keep the record, change
        // nothing about it) but never appears here, because this is the screen
        // where real money is approved and a five-figure test line sitting above
        // a real request is a misclick waiting to happen. The count is returned
        // so the screen can say plainly that something is held back.
        const [items, heldBack] = await Promise.all([
          prisma.payout.findMany({
            where: MEMBER_PAYOUT_WHERE,
            orderBy: { requestedAt: 'desc' },
            take: 50,
            include: { user: { select: { username: true } } }
          }),
          prisma.payout.count({ where: { id: { in: NON_MEMBER_PAYOUTS.map((r) => r.id) } } })
        ]);
        return ok({
          items,
          heldBack,
          heldBackNote: 'سطر محفوظ للمراجعة، مش طلب عضو، ومستبعد من الطابور ومن كل إجمالي.'
        });
      }
      case 'staff': {
        await requirePermission(actor, 'staff.shifts');
        const items = await prisma.staffMember.findMany({
          include: { user: { select: { id: true, username: true, email: true, status: true, role: true, isRoot: true, lastActiveAt: true, profile: true, shift: true } } }
        });
        const actorPerms = await permissionsFor(actor);
        return ok({ items, departments: DEPARTMENTS, permissions: PERMISSIONS, serverNow: new Date(), actorId: actor.id, canManage: hasPermission({ ...actor, permissions: actorPerms }, 'staff.manage') });
      }
      case 'shifts': {
        await requirePermission(actor, 'staff.shifts');
        const items = await prisma.staffShift.findMany({
          include: { user: { select: { id: true, username: true, profile: { select: { displayName: true } } } } }
        });
        return ok({ items });
      }
      case 'audit': {
        await requirePermission(actor, 'audit.read');
        const items = await prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: { actor: { select: { username: true } } }
        });
        return ok({ items });
      }
      case 'games': {
        await requirePermission(actor, 'games.read');
        const [byKind, recent, total] = await Promise.all([
          prisma.casinoBet.groupBy({ by: ['game'], _count: { _all: true }, _sum: { betPoints: true, payoutPoints: true } }),
          prisma.casinoBet.findMany({
            orderBy: { createdAt: 'desc' },
            take: 40,
            include: { user: { select: { username: true } } }
          }),
          prisma.casinoBet.count()
        ]);
        return ok({ byKind, recent, total });
      }
      case 'casino': {
        await requirePermission(actor, 'games.read');
        const since = new Date(Date.now() - 24 * 3600 * 1000);
        const [bets24h, wagered, paidOut, openSports] = await Promise.all([
          prisma.casinoBet.count({ where: { createdAt: { gte: since } } }),
          prisma.casinoBet.aggregate({ _sum: { betPoints: true }, where: { createdAt: { gte: since } } }),
          prisma.casinoBet.aggregate({ _sum: { payoutPoints: true }, where: { createdAt: { gte: since } } }),
          prisma.sportsPrediction.count({ where: { status: 'PENDING' } })
        ]);
        const wageredSum = wagered._sum.betPoints ?? 0;
        const payoutSum = paidOut._sum.payoutPoints ?? 0;
        return ok({
          bets24h,
          wagered: wageredSum,
          paidOut: payoutSum,
          hold: wageredSum - payoutSum,
          rtp: wageredSum > 0 ? Math.round((payoutSum / wageredSum) * 1000) / 10 : 0,
          openSports
        });
      }
      case 'providers': {
        await requirePermission(actor, 'games.read');
        const items = await prisma.provider.findMany({
          orderBy: { createdAt: 'asc' },
          include: { _count: { select: { games: true } } }
        });
        const logs = await prisma.providerLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 });
        return ok({ items, logs });
      }
      case 'sports': {
        await requirePermission(actor, 'games.read');
        const [events, openCount] = await Promise.all([
          prisma.sportsEvent.findMany({ orderBy: { startsAt: 'asc' }, take: 60 }),
          prisma.sportsPrediction.count({ where: { status: 'PENDING' } })
        ]);
        return ok({ items: events, openPredictions: openCount });
      }
      case 'wallets': {
        await requirePermission(actor, 'users.read');
        const grouped = await prisma.walletAccount.groupBy({ by: ['kind'], _sum: { balance: true }, _count: { _all: true } });
        const top = await prisma.walletAccount.findMany({
          orderBy: { balance: 'desc' },
          take: 25,
          include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
        });
        return ok({ grouped, top });
      }
      case 'transactions': {
        await requirePermission(actor, 'users.read');
        const [walletEntries, pointsEntries] = await Promise.all([
          prisma.walletEntry.findMany({
            orderBy: { createdAt: 'desc' },
            take: 60,
            include: { account: { include: { user: { select: { username: true } } } } }
          }),
          prisma.pointsLedger.findMany({
            orderBy: { createdAt: 'desc' },
            take: 40,
            include: { user: { select: { username: true } } }
          })
        ]);
        return ok({ walletEntries, pointsEntries });
      }
      case 'withdrawals': {
        await requirePermission(actor, 'payouts.review');
        const [payouts, byStatus] = await Promise.all([
          prisma.payout.findMany({
            where: MEMBER_PAYOUT_WHERE,
            orderBy: { requestedAt: 'desc' },
            take: 80,
            include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
          }),
          // Grouped per currency as well as per status: a total that adds EGP to
          // USD is not a total, so the screen shows one figure per currency and
          // never merges them.
          prisma.payout.groupBy({
            by: ['status', 'currency'],
            where: MEMBER_PAYOUT_WHERE,
            _sum: { amountCents: true },
            _count: { _all: true }
          })
        ]);
        return ok({
          items: payouts,
          byStatus,
          withdrawalsEnabled: false,
          note:
            '\u0627\u0644\u0633\u062d\u0628 \u0627\u0644\u0646\u0642\u062f\u064a \u0645\u0639\u0637\u0651\u0644 \u062d\u062a\u0649 \u0627\u0633\u062a\u0643\u0645\u0627\u0644 \u0627\u0644\u062a\u0631\u062e\u064a\u0635 \u0648 KYC/AML. \u0627\u0644\u0637\u0644\u0628\u0627\u062a \u0627\u0644\u0645\u0639\u0631\u0648\u0636\u0629 \u0644\u0644\u0645\u0631\u0627\u062c\u0639\u0629 \u0641\u0642\u0637.'
        });
      }
      case 'promotions': {
        await requirePermission(actor, 'settings.read');
        const now = new Date();
        // A window that ran out is closed before anything is read, so no screen
        // ever shows an expired placement as live.
        await expirePromotions(now);
        const [products, live, recent] = await Promise.all([
          prisma.promotionProduct.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
          prisma.promotionOrder.findMany({
            where: { status: 'ACTIVE', endsAt: { gt: now } },
            orderBy: { endsAt: 'asc' },
            include: { user: { select: { username: true } }, product: { select: { name: true } } }
          }),
          prisma.promotionOrder.findMany({
            orderBy: { createdAt: 'desc' },
            take: 30,
            include: { user: { select: { username: true } }, product: { select: { name: true } } }
          })
        ]);
        return ok({ products, live, recent });
      }
      case 'topups': {
        await requirePermission(actor, 'settings.read');
        // Age out anything nobody decided before reading the queue, so the
        // owner's pending table only ever shows requests that are still live.
        await expireStaleTopUps();
        // Pending first, oldest first: the owner works the queue from the top.
        const [config, pending, recent] = await Promise.all([
          topUpConfig(),
          prisma.topUpRequest.findMany({
            where: { status: 'PENDING' },
            orderBy: { createdAt: 'asc' },
            include: { user: { select: { username: true, pointsBalance: true } } }
          }),
          prisma.topUpRequest.findMany({
            where: { status: { in: ['PAID', 'REJECTED', 'CANCELED', 'EXPIRED'] } },
            orderBy: { decidedAt: 'desc' },
            take: 30,
            include: { user: { select: { username: true } } }
          })
        ]);
        return ok({ config, pending, recent });
      }
      case 'promotions-external': {
        await requirePermission(actor, 'settings.read');
        const [services, queue, recent, providerConfigured] = await Promise.all([
          prisma.promotionService.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
          prisma.externalOrder.findMany({
            where: { status: { in: ['PAID', 'SENT_TO_PROVIDER'] } },
            orderBy: { createdAt: 'asc' },
            include: { user: { select: { username: true } }, service: { select: { name: true } } }
          }),
          prisma.externalOrder.findMany({
            where: { status: { in: ['DELIVERED', 'FAILED', 'REFUNDED', 'CANCELED'] } },
            orderBy: { updatedAt: 'desc' },
            take: 30,
            include: { user: { select: { username: true } }, service: { select: { name: true } } }
          }),
          externalProviderConfigured()
        ]);
        return ok({ services, queue, recent, providerConfigured });
      }
      case 'security': {
        await requirePermission(actor, 'audit.read');
        const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
        const [sessions, revoked, failedLogins, recentAudit] = await Promise.all([
          prisma.loginSession.count({ where: { revokedAt: null, lastSeenAt: { gte: since } } }),
          prisma.loginSession.count({ where: { revokedAt: { not: null } } }),
          prisma.auditLog.count({ where: { action: 'LOGIN_FAILED', createdAt: { gte: since } } }),
          prisma.auditLog.findMany({
            where: { action: { in: ['LOGIN_FAILED', 'USER_BAN', 'SETTINGS_UPDATE', 'WALLET_ADJUST'] } },
            orderBy: { createdAt: 'desc' },
            take: 40,
            include: { actor: { select: { username: true } } }
          })
        ]);
        const devices = await prisma.loginSession.findMany({
          orderBy: { lastSeenAt: 'desc' },
          take: 40,
          where: { revokedAt: null },
          include: {
            user: {
              select: {
                username: true,
                // The country the account declared, so each session row can be
                // flagged when it disagrees with the connection's country.
                profile: { select: { country: true } }
              }
            }
          }
        });
        return ok({ sessions, revoked, failedLogins, recentAudit, devices });
      }
      case 'health': {
        await requirePermission(actor, 'settings.read');
        const since24 = new Date(Date.now() - 24 * 3600 * 1000);
        const [
          providerErrors,
          providerErrorRows,
          telegramTotal,
          telegramFailures,
          telegramFailureRows,
          rateLimitedKeys,
          rateLimitRows,
          pushSubs,
          fcmTokens
        ] = await Promise.all([
          prisma.providerLog.count({ where: { level: 'error', createdAt: { gte: since24 } } }),
          prisma.providerLog.findMany({
            where: { level: 'error' },
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: { provider: { select: { name: true } } }
          }),
          prisma.telegramSendLog.count({ where: { createdAt: { gte: since24 } } }),
          prisma.telegramSendLog.count({ where: { ok: false, createdAt: { gte: since24 } } }),
          prisma.telegramSendLog.findMany({
            where: { ok: false },
            orderBy: { createdAt: 'desc' },
            take: 10
          }),
          prisma.rateLimit.count({ where: { expiresAt: { gt: new Date() } } }),
          prisma.rateLimit.findMany({ where: { expiresAt: { gt: new Date() } }, orderBy: { count: 'desc' }, take: 10 }),
          prisma.pushSubscription.count(),
          prisma.fcmToken.count()
        ]);

        // Live configuration probes: the page must not claim a service is fine
        // because a log happens to be quiet.
        let dbLatencyMs = 0;
        let dbOk = true;
        try {
          const t0 = Date.now();
          await prisma.$queryRaw`SELECT 1`;
          dbLatencyMs = Date.now() - t0;
        } catch {
          dbOk = false;
        }
        const probes = {
          database: { ok: dbOk, latencyMs: dbLatencyMs },
          storage: { ok: storageConfigured() },
          email: { ok: emailConfigured() }
        };

        const aiError = lastAiError();
        const status = overallStatus({
          providerErrors,
          telegramFailures,
          aiError: Boolean(aiError),
          rateLimitedKeys
        });

        return ok({
          status,
          generatedAt: new Date().toISOString(),
          providerErrors,
          providerErrorMessage: describeProviderErrors(providerErrors),
          providerErrorRows: providerErrorRows.map((r) => ({
            id: r.id,
            provider: r.provider?.name ?? r.providerId,
            action: r.action,
            message: r.message,
            createdAt: r.createdAt
          })),
          telegram: { total: telegramTotal, failures: telegramFailures, failuresRows: telegramFailureRows },
          rateLimitedKeys,
          rateLimitRows: rateLimitRows.map((r) => ({ key: maskKey(r.key), count: r.count, expiresAt: r.expiresAt })),
          pushSubs,
          fcmTokens,
          aiError,
          probes
        });
      }
      case 'diagnostics': {
        await requirePermission(actor, 'settings.read');

        // Everything here is read from the running process or from the
        // database itself. Nothing is estimated and no secret is echoed: the
        // configuration checks return booleans, never values.
        const dbStart = Date.now();
        let dbOk = true;
        let dbError: string | null = null;
        try {
          await prisma.$queryRaw`SELECT 1`;
        } catch (e) {
          dbOk = false;
          dbError = e instanceof Error ? e.message.slice(0, 200) : 'DB_UNREACHABLE';
        }
        const dbLatencyMs = Date.now() - dbStart;

        // Every read below reports its own failure. A failed count must never
        // arrive as 0: "we could not read it" and "it is zero" are different
        // facts, and this page exists to be believed.
        let migrations: { migration_name: string; finished_at: Date | null }[] = [];
        let migrationsError: string | null = null;
        try {
          migrations = await prisma.$queryRaw<{ migration_name: string; finished_at: Date | null }[]>`
            SELECT migration_name, finished_at
            FROM "_prisma_migrations"
            WHERE finished_at IS NOT NULL
            ORDER BY finished_at DESC
            LIMIT 5
          `;
        } catch (e) {
          migrationsError = e instanceof Error ? e.message.slice(0, 200) : 'MIGRATIONS_UNREADABLE';
        }

        const canPayouts = hasPermission({ ...actor, permissions: await permissionsFor(actor) }, 'payouts.review');
        let counts: { users: number; videos: number; openTickets: number; pendingPayouts: number | null; openReports: number } | null = null;
        let countsError: string | null = null;
        try {
          const [users, videos, openTickets, pendingPayouts, openReports] = await Promise.all([
            prisma.user.count(),
            prisma.video.count(),
            prisma.supportTicket.count({ where: { status: 'OPEN' } }),
            canPayouts ? prisma.payout.count({ where: { status: 'REQUESTED' } }) : Promise.resolve(null),
            prisma.report.count({ where: { status: 'OPEN' } })
          ]);
          counts = { users, videos, openTickets, pendingPayouts, openReports };
        } catch (e) {
          countsError = e instanceof Error ? e.message.slice(0, 200) : 'COUNTS_UNREADABLE';
        }

        let lastAudit: { action: string; createdAt: Date; targetType: string | null }[] = [];
        let lastAuditError: string | null = null;
        try {
          lastAudit = await prisma.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: { action: true, createdAt: true, targetType: true }
          });
        } catch (e) {
          lastAuditError = e instanceof Error ? e.message.slice(0, 200) : 'AUDIT_UNREADABLE';
        }

        return ok({
          runtime: {
            node: process.version,
            env: process.env.NODE_ENV ?? 'unknown',
            region: process.env.VERCEL_REGION ?? null,
            deployment: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
            branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
            uptimeSeconds: Math.round(process.uptime())
          },
          database: { ok: dbOk, latencyMs: dbLatencyMs, error: dbError, migrations, migrationsError },
          config: {
            storage: storageConfigured(),
            email: emailConfigured(),
            cronSecret: Boolean(process.env.CRON_SECRET),
            payoutsEnabled: await isPayoutsEnabled(),
            // Both read the same source the feature itself reads: the AI key can
            // live in the Setting table, and push generates its own VAPID keys,
            // so an env-only check reports a working setup as "not configured".
            aiProvider: (await loadAiConfig()).source !== 'none',
            push: await pushConfigured()
          },
          counts,
          countsError,
          lastAudit,
          lastAuditError
        });
      }
      case 'fraud': {
        await requirePermission(actor, 'audit.read');
        const since24 = new Date(Date.now() - 24 * 3600 * 1000);
        const since7 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
        const [sharedIps, viewFarming, pointsVelocity, offerwallIps, loginFailures] = await Promise.all([
          prisma.$queryRaw<{ ip: string; accounts: number; events: number }[]>`
            SELECT "ipMasked" AS ip,
                   COUNT(DISTINCT "userId")::int AS accounts,
                   COUNT(*)::int AS events
            FROM "LoginSession"
            WHERE "ipMasked" IS NOT NULL AND "createdAt" >= ${since24}
            GROUP BY 1
            HAVING COUNT(DISTINCT "userId") >= ${FRAUD_THRESHOLDS.sharedIpAccounts}
            ORDER BY accounts DESC, events DESC
            LIMIT 20`,
          prisma.$queryRaw<
            { videoId: string; maxViewersPerIp: number; views: number; ips: number }[]
          >`
            WITH per_ip AS (
              SELECT "videoId", "ipHash", COUNT(DISTINCT "viewerKey")::int AS viewers
              FROM "ViewEvent"
              WHERE "ipHash" IS NOT NULL AND "createdAt" >= ${since7}
              GROUP BY 1, 2
            ), per_video AS (
              SELECT "videoId", MAX(viewers)::int AS max_viewers, SUM(viewers)::int AS viewers_total
              FROM per_ip
              GROUP BY 1
            )
            SELECT pv."videoId" AS "videoId",
                   pv.max_viewers AS "maxViewersPerIp",
                   pv.viewers_total AS views,
                   (SELECT COUNT(DISTINCT ve."ipHash")::int FROM "ViewEvent" ve WHERE ve."videoId" = pv."videoId") AS ips
            FROM per_video pv
            WHERE pv.max_viewers >= ${FRAUD_THRESHOLDS.videoViewersPerIp}
            ORDER BY pv.max_viewers DESC
            LIMIT 20`,
          prisma.$queryRaw<{ userId: string; username: string; points: number; entries: number }[]>`
            SELECT p."userId" AS "userId",
                   u.username AS username,
                   SUM(p.amount)::int AS points,
                   COUNT(*)::int AS entries
            FROM "PointsLedger" p
            JOIN "User" u ON u.id = p."userId"
            WHERE p.amount > 0 AND p."createdAt" >= ${since24}
            GROUP BY 1, 2
            HAVING SUM(p.amount) >= ${FRAUD_THRESHOLDS.pointsPerDay}
            ORDER BY points DESC
            LIMIT 20`,
          prisma.$queryRaw<{ ip: string; accounts: number; credits: number }[]>`
            SELECT c."ipHash" AS ip,
                   COUNT(DISTINCT c."userId")::int AS accounts,
                   COALESCE(SUM(c.credits), 0)::int AS credits
            FROM "OfferwallConversion" c
            WHERE c."ipHash" IS NOT NULL AND c."createdAt" >= ${since7}
            GROUP BY 1
            HAVING COUNT(DISTINCT c."userId") >= ${FRAUD_THRESHOLDS.offerwallAccountsPerIp}
            ORDER BY accounts DESC, credits DESC
            LIMIT 20`,
          prisma.$queryRaw<{ userId: string; username: string; failures: number }[]>`
            SELECT e."userId" AS "userId",
                   u.username AS username,
                   COUNT(*)::int AS failures
            FROM "LoginEvent" e
            JOIN "User" u ON u.id = e."userId"
            WHERE e.ok = false AND e."createdAt" >= ${since24}
            GROUP BY 1, 2
            HAVING COUNT(*) >= ${FRAUD_THRESHOLDS.failedLogins}
            ORDER BY failures DESC
            LIMIT 20`
        ]);

        const signals = rankSignals(
          [
            ...sharedIps.map(sharedIpSignal),
            ...viewFarming.map(viewFarmingSignal),
            ...pointsVelocity.map(pointsVelocitySignal),
            ...offerwallIps.map(offerwallIpSignal),
            ...loginFailures.map(loginFailureSignal)
          ].filter((s): s is Signal => s !== null)
        );

        return ok({
          windowHours: 24,
          viewWindowDays: 7,
          generatedAt: new Date().toISOString(),
          signals,
          summary: summarizeSignals(signals)
        });
      }
      case 'vip': {
        await requirePermission(actor, 'users.read');
        const counts = await prisma.user.groupBy({ by: ['role'], _count: { _all: true } });
        return ok({ tiers: VIP_TIERS, counts });
      }
      case 'settings': {
        await requirePermission(actor, 'settings.read');
        const rows = await prisma.setting.findMany();
        // Show the value in force, not only the rows someone happened to save.
        // A setting that has never been touched still has a default, and a blank
        // box next to "video points" reads as zero.
        const stored = new Map(rows.map((r) => [r.key, r.value]));
        const items = Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => ({
          key,
          value: stored.has(key) ? stored.get(key) : fallback
        }));
        for (const row of rows) {
          if (!(row.key in DEFAULT_SETTINGS)) items.push({ key: row.key, value: row.value });
        }
        return ok({ items });
      }
      case 'balance': {
        await requirePermission(actor, 'users.write');
        const [recentPoints, recentCash] = await Promise.all([
          prisma.pointsLedger.findMany({
            where: { reason: 'ADMIN_ADJUSTMENT' },
            orderBy: { createdAt: 'desc' },
            take: 25,
            include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
          }),
          prisma.earningsLedger.findMany({
            where: { refType: 'admin_credit' },
            orderBy: { createdAt: 'desc' },
            take: 25,
            include: { user: { select: { username: true, profile: { select: { displayName: true } } } } }
          })
        ]);
        return ok({ recentPoints, recentCash });
      }
      case 'tickets': {
        // support.read sees everything; other staff see only tickets transferred to their department.
        const perms = await permissionsFor(actor);
        let scope: { department: string } | undefined;
        if (!isRootActor(actor) && !perms.includes('support.read')) {
          const sm = await prisma.staffMember.findUnique({ where: { userId: actor.id }, select: { department: true, active: true } });
          if (!sm?.active) throw new ApiError(403, 'غير مصرح', 'FORBIDDEN');
          scope = { department: sm.department };
        }
        const items = await prisma.supportTicket.findMany({
          where: scope,
          orderBy: { updatedAt: 'desc' },
          take: 50,
          include: { user: { select: { username: true } }, _count: { select: { messages: true } } }
        });
        const aIds = Array.from(new Set(items.map((t) => t.assigneeId).filter((x): x is string => Boolean(x))));
        const aUsers = aIds.length ? await prisma.user.findMany({ where: { id: { in: aIds } }, select: { id: true, username: true } }) : [];
        const aMap = new Map(aUsers.map((u) => [u.id, u.username]));
        return ok({ items: items.map((t) => ({ ...t, assigneeUsername: t.assigneeId ? aMap.get(t.assigneeId) ?? null : null })) });
      }
      default:
        throw new ApiError(404, 'مسار إداري غير معروف', 'NOT_FOUND');
    }
  } catch (e) {
    return handleError(e);
  }
}

/* ------------------------------- WRITE ------------------------------- */
const bodySchema = z.record(z.unknown());

export async function POST(req: Request, { params }: Ctx) {
  try {
    const actor = await requireStaff();
    const ip = clientIp(req);
    const [resource, id, action] = params.path;
    const body = bodySchema.parse(await readJson(req));

    switch (resource) {
      case 'promotions': {
        await requirePermission(actor, 'settings.write');
        // The product row is the only place a price can come from, so every
        // field is validated here before it can reach a member's screen.
        const kind = z.enum(['FEATURED', 'VERIFIED_BADGE', 'UPLOAD_SLOTS', 'BANNER_SLOT']).parse(body.kind);
        const priceKind = z.enum(['POINTS', 'CASH']).parse(body.priceKind ?? 'POINTS');
        const name = z.string().trim().min(2).max(80).parse(body.name);
        const description = typeof body.description === 'string' ? body.description.slice(0, 400) : null;
        const pricePoints = z.number().int().min(0).max(10_000_000).parse(body.pricePoints ?? 0);
        const priceCents = z.number().int().min(0).max(100_000_000).parse(body.priceCents ?? 0);
        const durationDays = z.number().int().min(1).max(365).parse(body.durationDays ?? 7);
        const stock =
          body.stock === null || body.stock === undefined
            ? null
            : z.number().int().min(0).max(1_000_000).parse(body.stock);
        const active = body.active === undefined ? true : Boolean(body.active);
        const sortOrder = z.number().int().min(0).max(9999).parse(body.sortOrder ?? 0);
        if (priceKind === 'POINTS' && pricePoints <= 0) throw new ApiError(422, 'السعر لازم يكون أكبر من صفر', 'BAD_PRICE');
        if (priceKind === 'CASH' && priceCents <= 0) throw new ApiError(422, 'السعر لازم يكون أكبر من صفر', 'BAD_PRICE');
        const data = { kind, name, description, priceKind, pricePoints, priceCents, durationDays, stock, active, sortOrder };
        const product = id
          ? await prisma.promotionProduct.update({ where: { id }, data })
          : await prisma.promotionProduct.create({ data });
        await audit({
          actorId: actor.id,
          action: 'SETTINGS_UPDATE',
          targetType: 'promotionProduct',
          targetId: product.id,
          metadata: { kind, priceKind, pricePoints, priceCents, durationDays, stock, active },
          ip
        });
        return ok({ product });
      }
      case 'topups': {
        await requirePermission(actor, 'settings.write');
        // Two jobs on this screen: the rate the owner edits, and the decision on
        // one waiting request. The rate never rewrites a request already filed.
        if (body.config && typeof body.config === 'object') {
          const cfg = z
            .object({
              enabled: z.boolean().optional(),
              egpPer1000Points: z.number().min(0).max(100_000),
              minPoints: z.number().int().min(1).max(10_000_000),
              maxPoints: z.number().int().min(1).max(100_000_000)
            })
            .parse(body.config);
          if (cfg.maxPoints < cfg.minPoints) {
            throw new ApiError(422, 'الحد الأقصى لازم يكون أكبر من الحد الأدنى', 'BAD_LIMITS');
          }
          // A buy price at or below what points are worth back turns the top-up
          // into a payout machine: buy 1,000 points, redeem them for more. The
          // screen warns as you type; this is the same rule on the server, where
          // it cannot be skipped, and it can only be passed on purpose.
          const redeemEgpPer1000Points = 1000 / POINTS_PER_EGP;
          if (
            cfg.egpPer1000Points > 0 &&
            cfg.egpPer1000Points <= redeemEgpPer1000Points &&
            body.forceBelowRedeem !== true
          ) {
            throw new ApiError(
              422,
              `سعر الألف نقطة لازم يبقى أعلى من سعر الاسترجاع (${redeemEgpPer1000Points.toFixed(2)} ج.م)، وإلا العضو يشتري النقط ويسترجعها بمكسب`,
              'TOPUP_RATE_BELOW_REDEEM'
            );
          }
          if (typeof cfg.enabled === 'boolean') await setSetting('topupEnabled', cfg.enabled, actor.id);
          await setSetting('topupEgpPer1000Points', cfg.egpPer1000Points, actor.id);
          await setSetting('topupMinPoints', cfg.minPoints, actor.id);
          await setSetting('topupMaxPoints', cfg.maxPoints, actor.id);
          await audit({
            actorId: actor.id,
            action: 'SETTINGS_UPDATE',
            targetType: 'topup_config',
            metadata: cfg,
            ip
          });
          return ok({ config: await topUpConfig() });
        }
        if (!id) throw new ApiError(422, 'معرّف الطلب مطلوب', 'MISSING_ID');
        const res = await decideTopUpRequest({
          id,
          reviewerId: actor.id,
          approve: Boolean(body.approve),
          reviewNote: typeof body.reviewNote === 'string' ? body.reviewNote : null,
          ip
        });
        return ok(res);
      }
      case 'promotions-external': {
        await requirePermission(actor, 'settings.write');
        // Two jobs here: the service row the owner edits, and the decision on one
        // order. A service with no price stays unbuyable no matter what else is set.
        if (body.service && typeof body.service === 'object') {
          const raw = body.service as Record<string, unknown>;
          const svc = z
            .object({
              id: z.string().optional(),
              network: z.enum(['TELEGRAM', 'TIKTOK', 'INSTAGRAM', 'FACEBOOK']),
              kind: z.enum(['MEMBERS', 'VIEWS', 'FOLLOWERS', 'LIKES']),
              name: z.string().trim().min(2).max(80),
              description: z.string().max(400).nullable().optional(),
              pricePointsPer1000: z.number().int().min(0).max(100_000_000),
              minQuantity: z.number().int().min(1).max(100_000_000),
              maxQuantity: z.number().int().min(1).max(1_000_000_000),
              providerCostCents: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
              providerServiceId: z.string().max(80).nullable().optional(),
              active: z.boolean(),
              sortOrder: z.number().int().min(0).max(9999).optional()
            })
            .parse(raw);
          if (svc.maxQuantity < svc.minQuantity) {
            throw new ApiError(422, 'الحد الأقصى لازم يكون أكبر من الأدنى', 'BAD_LIMITS');
          }
          if (svc.active && svc.pricePointsPer1000 <= 0) {
            throw new ApiError(422, 'مش ينفع تفتح خدمة من غير سعر', 'BAD_PRICE');
          }
          const data = {
            network: svc.network,
            kind: svc.kind,
            name: svc.name,
            description: svc.description ?? null,
            pricePointsPer1000: svc.pricePointsPer1000,
            minQuantity: svc.minQuantity,
            maxQuantity: svc.maxQuantity,
            providerCostCents: svc.providerCostCents ?? null,
            providerServiceId: svc.providerServiceId?.trim() || null,
            active: svc.active,
            sortOrder: svc.sortOrder ?? 0
          };
          const service = svc.id
            ? await prisma.promotionService.update({ where: { id: svc.id }, data })
            : await prisma.promotionService.create({ data });
          await audit({
            actorId: actor.id,
            action: 'SETTINGS_UPDATE',
            targetType: 'promotionService',
            targetId: service.id,
            metadata: { network: svc.network, kind: svc.kind, pricePointsPer1000: svc.pricePointsPer1000, active: svc.active },
            ip
          });
          return ok({ service });
        }
        const orderId = typeof body.orderId === 'string' ? body.orderId : id;
        if (!orderId) throw new ApiError(422, 'معرّف الطلب مطلوب', 'MISSING_ID');
        const action = z.enum(['DELIVER', 'FAIL']).parse(body.action);
        const res = await decideExternalOrder({
          id: orderId,
          actorId: actor.id,
          action,
          note: typeof body.note === 'string' ? body.note : null
        });
        return ok(res);
      }
      case 'users': {
        await requirePermission(actor, 'users.write');
        if (!id) throw new ApiError(422, 'معرّف المستخدم مطلوب', 'MISSING_ID');

        // Grant or revoke the blue check directly from the users table.
        if (typeof body.verified === 'boolean') {
          await setUserVerified(
            { actorId: actor.id, ip },
            id,
            body.verified,
            typeof body.note === 'string' ? body.note : null
          );
          return ok({ updated: true, verified: body.verified });
        }

        const status = z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']).parse(body.status);
        await setUserStatus({ actorId: actor.id, ip }, id, status);
        return ok({ updated: true });
      }
      case 'videos': {
        await requirePermission(actor, 'videos.moderate');
        if (!id) throw new ApiError(422, 'معرّف الفيديو مطلوب', 'MISSING_ID');
        const status = z.enum(['DRAFT', 'PUBLISHED', 'BLOCKED', 'REJECTED']).parse(body.status);
        const note = typeof body.note === 'string' ? body.note : null;
        await moderateVideo({ actorId: actor.id, ip }, id, status, note);
        return ok({ updated: true });
      }
      case 'reports': {
        await requirePermission(actor, 'reports.resolve');
        if (!id) throw new ApiError(422, 'معرّف البلاغ مطلوب', 'MISSING_ID');
        const status = z.enum(['IN_REVIEW', 'RESOLVED', 'REJECTED']).parse(body.status);
        const resolution = typeof body.resolution === 'string' ? body.resolution : null;
        await resolveReport({ actorId: actor.id, ip }, id, status, resolution);
        return ok({ updated: true });
      }
      case 'campaigns': {
        await requirePermission(actor, 'ads.review');
        if (!id) throw new ApiError(422, 'معرّف الحملة مطلوب', 'MISSING_ID');
        const status = z.enum(['ACTIVE', 'PAUSED', 'REJECTED', 'PENDING_REVIEW']).parse(body.status);
        const note = typeof body.note === 'string' ? body.note.slice(0, 500) : undefined;
        const campaign = await prisma.campaign.update({ where: { id }, data: { status, reviewNote: note } });
        await notify({
          userId: campaign.ownerId,
          type: 'CAMPAIGN',
          title: status === 'ACTIVE' ? 'تم اعتماد حملتك الإعلانية' : 'تحديث حالة الحملة',
          body: note,
          link: '/ads'
        });
        await audit({ actorId: actor.id, action: 'CAMPAIGN_REVIEW', targetType: 'campaign', targetId: id, metadata: { status, note }, ip });
        return ok({ updated: true });
      }
      case 'earnings': {
        await requirePermission(actor, 'earnings.review');
        if (!id) throw new ApiError(422, 'معرّف القيد مطلوب', 'MISSING_ID');
        const to = z.enum(['VERIFIED', 'APPROVED', 'PAYABLE', 'PAID', 'REJECTED']).parse(body.status);
        const entry = await prisma.earningsLedger.findUnique({ where: { id } });
        if (!entry) throw new ApiError(404, 'القيد غير موجود', 'NOT_FOUND');
        if (!canTransition(entry.status, to)) throw new ApiError(409, 'انتقال حالة غير مسموح', 'BAD_TRANSITION');

        // Sensitive money states require a second, different approver.
        if (to === 'PAYABLE' || to === 'PAID') {
          const approverId = typeof body.approverId === 'string' ? body.approverId : null;
          // The root owner runs the platform alone, so they may confirm alone.
          // Any other staff member still needs a second, different approver.
          if (!actor.isRoot && !dualApprovalOk(actor.id, approverId)) {
            throw new ApiError(403, 'هذه العملية تتطلب موافقة مزدوجة من موظف آخر', 'DUAL_APPROVAL_REQUIRED');
          }
        }
        await transitionEarning(id, to, { actorId: actor.id, note: typeof body.note === 'string' ? body.note : undefined });
        await notify({
          userId: entry.userId,
          type: 'EARNINGS',
          title: `تحديث حالة أرباحك: ${to}`,
          link: '/wallet'
        });
        await audit({ actorId: actor.id, action: 'EARNINGS_UPDATE', targetType: 'earnings', targetId: id, metadata: { to }, ip });
        return ok({ updated: true });
      }
      case 'payouts': {
        await requirePermission(actor, 'payouts.review');
        if (!id) throw new ApiError(422, 'معرّف الطلب مطلوب', 'MISSING_ID');
        if (!isPayoutsEnabled()) throw new ApiError(403, 'الصرف النقدي معطّل', 'PAYOUTS_DISABLED');
        const current = await prisma.payout.findUnique({ where: { id }, select: { status: true } });
        if (!current) throw new ApiError(404, 'طلب الصرف غير موجود', 'PAYOUT_NOT_FOUND');
        // A closed request stays closed. Hiding the buttons is not enough: a paid or
        // rejected request must not move again through the API either.
        if (current.status === 'PAID' || current.status === 'REJECTED') {
          throw new ApiError(409, 'الطلب مغلق ولا يمكن تغيير حالته', 'PAYOUT_CLOSED');
        }
        const status = z.enum(['APPROVED', 'PROCESSING', 'PAID', 'REJECTED']).parse(body.status);
        if (status === 'PAID') {
          const approverId = typeof body.approverId === 'string' ? body.approverId : null;
          // The root owner runs the platform alone, so they may confirm alone.
          // Any other staff member still needs a second, different approver.
          if (!actor.isRoot && !dualApprovalOk(actor.id, approverId)) {
            throw new ApiError(403, 'تأكيد الدفع يتطلب موافقة مزدوجة', 'DUAL_APPROVAL_REQUIRED');
          }
        }
        await prisma.payout.update({
          where: { id },
          data: { status, reviewedAt: new Date(), paidAt: status === 'PAID' ? new Date() : null }
        });
        // Money left the platform: burn the matching PAYABLE ledger entries so
        // the same earnings can never be requested again.
        if (status === 'PAID') {
          const payout = await prisma.payout.findUnique({ where: { id }, select: { userId: true, amountCents: true } });
          if (payout) await consumePayable(payout.userId, payout.amountCents, actor.id);
        }
        // The requester must always know where their money stands.
        const reviewed = await prisma.payout.findUnique({
          where: { id },
          select: { userId: true, amountCents: true, currency: true }
        });
        if (reviewed) {
          const STATUS_AR: Record<string, string> = {
            APPROVED: 'تمت الموافقة على طلب السحب',
            PROCESSING: 'طلب السحب قيد التنفيذ',
            PAID: 'تم تحويل أرباحك',
            REJECTED: 'تم رفض طلب السحب'
          };
          await notify({
            userId: reviewed.userId,
            type: 'EARNINGS',
            title: STATUS_AR[status] ?? `حالة طلب السحب: ${status}`,
            body: `المبلغ: ${(reviewed.amountCents / 100).toFixed(2)} ${reviewed.currency}`,
            link: '/wallet'
          }).catch(() => null);
        }
        await audit({ actorId: actor.id, action: 'PAYOUT_REVIEW', targetType: 'payout', targetId: id, metadata: { status }, ip });
        return ok({ updated: true });
      }
      case 'shifts': {
        // Per-account working hours (Africa/Cairo). An active shift limits
        // that account's panel access and support notifications to the window.
        // Owner decision, 2026-12-03: the admin supervisor (staff.shifts) sets
        // schedules for the staff under him — never the root owner's, never
        // his own. Root actors are unrestricted.
        await requirePermission(actor, 'staff.shifts');
        const input = z
          .object({
            userId: z.string().min(1),
            days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
            startMin: z.number().int().min(0).max(1439),
            endMin: z.number().int().min(0).max(1439),
            active: z.boolean().default(true)
          })
          .parse(body);
        const staff = await prisma.staffMember.findUnique({ where: { userId: input.userId } });
        if (!staff) throw new ApiError(404, 'الحساب ليس حساب موظف', 'NOT_STAFF');
        const actorIsRoot = Boolean(actor.isRoot) || actor.role === 'ROOT_ADMIN';
        if (!actorIsRoot) {
          if (input.userId === actor.id) throw new ApiError(403, 'لا تقدر تحدد مواعيد حسابك بنفسك', 'NO_SELF_SHIFT');
          const target = await prisma.user.findUnique({ where: { id: input.userId }, select: { isRoot: true, role: true } });
          if (target?.isRoot || target?.role === 'ROOT_ADMIN') throw new ApiError(403, 'مواعيد المالك لا يحددها أحد غيره', 'NO_ROOT_SHIFT');
        }
        const shift = await prisma.staffShift.upsert({
          where: { userId: input.userId },
          create: { userId: input.userId, days: input.days, startMin: input.startMin, endMin: input.endMin, active: input.active },
          update: { days: input.days, startMin: input.startMin, endMin: input.endMin, active: input.active }
        });
        await audit({ actorId: actor.id, action: 'STAFF_UPDATE', targetType: 'staff_shift', targetId: shift.id, metadata: { userId: input.userId, days: input.days, startMin: input.startMin, endMin: input.endMin, active: input.active }, ip });
        return ok({ shift });
      }
      case 'staff': {
        await requirePermission(actor, 'staff.manage');
        if (id) {
          // Same rule the Command Center's roles console enforces: nobody edits
          // their own staff row, so a wrong click cannot lock the owner out of
          // the panel he is standing in. Two surfaces write this table, so the
          // rule has to live in both of them.
          const targetStaff = await prisma.staffMember.findUnique({ where: { id }, select: { userId: true } });
          if (targetStaff?.userId === actor.id) {
            throw new ApiError(403, 'مش مسموح تعدّل صلاحياتك بنفسك', 'SELF_EDIT');
          }
          const active = z.boolean().parse(body.active);
          const permissions = z.array(z.string()).optional().parse(body.permissions);
          let nextPermissions = permissions;
          if (nextPermissions && !isRootActor(actor)) {
            // Hiring access is granted by root only: other staff managers can neither add nor remove it.
            const current = await prisma.staffMember.findUnique({ where: { id }, select: { permissions: true } });
            nextPermissions = nextPermissions.filter((p) => p !== 'hiring.manage');
            if (current?.permissions.includes('hiring.manage')) nextPermissions.push('hiring.manage');
          }
          await prisma.staffMember.update({ where: { id }, data: { active, ...(nextPermissions ? { permissions: nextPermissions } : {}) } });
          await audit({ actorId: actor.id, action: 'STAFF_UPDATE', targetType: 'staff', targetId: id, metadata: { active }, ip });
          return ok({ updated: true });
        }
        const input = staffCreateSchema.parse(body);
        const dept = DEPARTMENTS[input.department];
        if (!dept) throw new ApiError(422, 'قسم غير معروف', 'BAD_DEPARTMENT');
        const exists = await prisma.user.findFirst({ where: { OR: [{ email: input.email }, { username: input.username }] } });
        if (exists) throw new ApiError(409, 'البريد أو اسم المستخدم مستخدم', 'ALREADY_EXISTS');
        const created = await prisma.user.create({
          data: {
            email: input.email.toLowerCase(),
            username: input.username,
            passwordHash: await hashPassword(input.password),
            role: 'STAFF',
            profile: { create: { displayName: input.displayName } },
            staff: {
              create: { department: input.department, title: input.title, permissions: dept.permissions }
            }
          },
          include: { staff: true }
        });
        await audit({ actorId: actor.id, action: 'STAFF_UPDATE', targetType: 'staff', targetId: created.id, metadata: { department: input.department }, ip });
        return ok({ staff: created.staff }, { status: 201 });
      }
      case 'providers': {
        await requirePermission(actor, 'games.manage');
        const slug = z.string().min(2).parse(body.slug ?? 'fortress-demo');
        const action = z.enum(['sync', 'status']).parse(body.action ?? 'sync');
        const provider = await prisma.provider.upsert({
          where: { slug },
          create: { slug, name: demoProvider.name, adapter: demoProvider.id, status: 'ACTIVE', demoOnly: true },
          update: {}
        });
        if (action === 'sync') {
          const res = await syncProvider(slug, demoProvider);
          await audit({ actorId: actor.id, action: 'PROVIDER_SYNC', targetType: 'provider', targetId: provider.id, metadata: res, ip });
          return ok(res);
        }
        const status = await demoProvider.status();
        await prisma.provider.update({ where: { id: provider.id }, data: { status } });
        await logProvider(provider.id, 'status', status);
        return ok({ status });
      }
      case 'sports': {
        await requirePermission(actor, 'games.manage');
        const action = z.enum(['settle', 'create']).parse(body.action ?? 'settle');
        if (action === 'settle') {
          const eventId = z.string().min(1).parse(body.eventId);
          const homeScore = z.number().int().min(0).max(99).parse(body.homeScore);
          const awayScore = z.number().int().min(0).max(99).parse(body.awayScore);
          const res = await settleEvent(eventId, homeScore, awayScore);
          await audit({ actorId: actor.id, action: 'SPORTS_SETTLE', targetType: 'sports_event', targetId: eventId, metadata: res, ip });
          return ok(res);
        }
        const created = await prisma.sportsEvent.create({
          data: {
            league: z.string().min(1).parse(body.league),
            leagueAr: typeof body.leagueAr === 'string' ? body.leagueAr : null,
            homeTeam: z.string().min(1).parse(body.homeTeam),
            awayTeam: z.string().min(1).parse(body.awayTeam),
            startsAt: new Date(z.string().parse(body.startsAt)),
            oddsHome: z.number().min(1.01).parse(body.oddsHome),
            oddsDraw: z.number().min(1.01).parse(body.oddsDraw),
            oddsAway: z.number().min(1.01).parse(body.oddsAway)
          }
        });
        await audit({ actorId: actor.id, action: 'SPORTS_CREATE', targetType: 'sports_event', targetId: created.id, ip });
        return ok({ created });
      }
      case 'wallets': {
        await requirePermission(actor, 'users.write');
        const userId = z.string().min(1).parse(body.userId);
        const kind = z.enum(['DEMO', 'REWARD']).parse(body.kind);
        const amount = z.number().int().min(-100000).max(100000).parse(body.amount);
        const note = typeof body.note === 'string' ? body.note.slice(0, 200) : 'تعديل إداري';
        if (kind === 'REWARD' && !isRootActor(actor)) {
          const r = await createBalanceRequest({ requesterId: actor.id, targetUserId: userId, kind: 'REWARD', amount, note: note.length >= 3 ? note : 'تعديل إداري', ip });
          return ok({ updated: false, pendingApproval: true, requestId: r.id });
        }
        await ensureAccounts(userId);
        const res = await applyEntry({
          userId,
          kind,
          delta: amount,
          reason: 'ADMIN_ADJUSTMENT',
          refType: 'admin_credit',
          refId: `${actor.id}:${Date.now()}`,
          // No natural key: each admin adjustment is a fresh intent, so it
          // deliberately passes none and the ref pair stays the audit trail.
          note
        });
        await audit({ actorId: actor.id, action: 'WALLET_ADJUST', targetType: 'user', targetId: userId, metadata: { kind, amount, note }, ip });
        return ok(res);
      }
      case 'vip': {
        await requirePermission(actor, 'users.write');
        const tiers = z.array(z.unknown()).parse(body.tiers);
        await setSetting('vipTiers' as never, tiers as never, actor.id);
        await audit({ actorId: actor.id, action: 'VIP_UPDATE', targetType: 'setting', targetId: 'vipTiers', metadata: { count: tiers.length }, ip });
        return ok({ updated: true });
      }
      case 'settings': {
        const key = z.string().min(2).max(50).parse(body.key);
        await setSetting(key as never, body.value, actor.id);
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'setting', targetId: key, metadata: { value: body.value as never }, ip });
        return ok({ updated: true });
      }
      case 'points': {
        await requirePermission(actor, 'users.write');
        const userId = z.string().cuid().parse(body.userId);
        const amount = z.number().int().min(-10000).max(10000).parse(body.amount);
        const note = typeof body.note === 'string' ? body.note.slice(0, 300) : 'تعديل إداري';
        if (!isRootActor(actor)) {
          const r = await createBalanceRequest({ requesterId: actor.id, targetUserId: userId, kind: 'POINTS', amount, note: note.length >= 3 ? note : 'تعديل إداري', ip });
          return ok({ updated: false, pendingApproval: true, requestId: r.id });
        }
        await awardPoints({ userId, amount, reason: 'ADMIN_ADJUSTMENT', note, idempotencyKey: `admin:${actor.id}:${Date.now()}` });
        await audit({ actorId: actor.id, action: 'POINTS_ADJUST', targetType: 'user', targetId: userId, metadata: { amount, note }, ip });
        return ok({ updated: true });
      }
      case 'balance': {
        await requirePermission(actor, 'users.write');
        const kind = z.enum(['points', 'cash']).parse(body.kind);
        const amount = z.number().positive().max(1_000_000).parse(body.amount);
        const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 300) : 'إضافة رصيد من الإدارة';

        // Resolve the target by id, username, or email so the admin can type either.
        const rawTarget = z.string().min(1).parse(body.target);
        const target = await prisma.user.findFirst({
          where: {
            OR: [{ id: rawTarget }, { username: rawTarget.replace(/^@/, '') }, { email: rawTarget }]
          },
          select: { id: true, username: true, pointsBalance: true }
        });
        if (!target) throw new ApiError(404, 'المستخدم غير موجود — راجع الآيدي أو اليوزر', 'NOT_FOUND');

        // Non-root staff never change a balance directly: it becomes a request for ROOT_ADMIN approval.
        if (!isRootActor(actor)) {
          const r = await createBalanceRequest({
            requesterId: actor.id,
            targetUserId: target.id,
            kind: kind === 'points' ? 'POINTS' : 'CASH',
            amount: kind === 'points' ? Math.round(amount) : Math.round(amount * 100),
            note,
            ip
          });
          return ok({ updated: false, pendingApproval: true, requestId: r.id, username: target.username });
        }

        if (kind === 'points') {
          const pts = Math.round(amount);
          if (pts < 1) throw new ApiError(422, 'عدد النقاط لازم يكون 1 على الأقل', 'BAD_AMOUNT');
          await awardPoints({
            userId: target.id,
            amount: pts,
            reason: 'ADMIN_ADJUSTMENT',
            note,
            idempotencyKey: `admin-credit:${actor.id}:${Date.now()}`
          });
          await notify({
            userId: target.id,
            type: 'SYSTEM',
            title: 'تمت إضافة نقاط لرصيدك 🎁',
            body: `أضافت الإدارة ${pts.toLocaleString('en-US')} نقطة لرصيدك. ${note}`,
            link: '/wallet'
          });
          await audit({
            actorId: actor.id,
            action: 'BALANCE_CREDIT',
            targetType: 'user',
            targetId: target.id,
            metadata: { kind, points: pts, note },
            ip
          });
          return ok({ updated: true, kind, points: pts, username: target.username });
        }

        // Cash credit lands straight in the earnings ledger as PAYABLE (EGP).
        const egpCents = Math.round(amount * 100);
        if (egpCents < 100) throw new ApiError(422, 'أقل مبلغ 1 جنيه', 'BAD_AMOUNT');
        const entry = await prisma.earningsLedger.create({
          data: {
            userId: target.id,
            amountCents: egpCents,
            currency: 'EGP',
            reason: 'ADJUSTMENT',
            status: 'PAYABLE',
            refType: 'admin_credit',
            note,
            idempotencyKey: `admin-cash:${actor.id}:${Date.now()}`
          }
        });
        await notify({
          userId: target.id,
          type: 'EARNINGS',
          title: 'تمت إضافة رصيد مالي 💰',
          body: `أضافت الإدارة ${amount.toLocaleString('en-US')} جنيه لأرباحك القابلة للسحب. ${note}`,
          link: '/wallet'
        });
        await audit({
          actorId: actor.id,
          action: 'BALANCE_CREDIT',
          targetType: 'user',
          targetId: target.id,
          metadata: { kind, egp: amount, note },
          ip
        });
        return ok({ updated: true, kind, egp: amount, entryId: entry.id, username: target.username });
      }
      case 'notifications': {
        await requirePermission(actor, 'notifications.send');
        const title = z.string().min(2).max(120).parse(body.title);
        const text = typeof body.body === 'string' ? body.body.slice(0, 500) : undefined;
        const userId = typeof body.userId === 'string' ? body.userId : null;
        if (userId) {
          await notify({ userId, type: 'SYSTEM', title, body: text });
          return ok({ sent: 1 });
        }
        const users = await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true }, take: 5000 });
        await prisma.notification.createMany({
          data: users.map((u) => ({ userId: u.id, type: 'SYSTEM' as const, title, body: text }))
        });
        await audit({ actorId: actor.id, action: 'SETTINGS_UPDATE', targetType: 'broadcast', metadata: { title }, ip });
        return ok({ sent: users.length });
      }
      default:
        throw new ApiError(404, 'مسار إداري غير معروف', 'NOT_FOUND');
    }
  } catch (e) {
    return handleError(e);
  }
}
