import type { PartnerLevel } from '@prisma/client';
import { prisma } from '../db';
import { ApiError } from '../http';
import { ensureReferralCode } from '../referral';
import { hashPart } from '../partners';
import { notify } from '../notify';
import {
  AGREEMENT_VERSION,
  agreementHash,
  canTransitionApplication,
  isFinalApplicationStatus
} from './foundation';
import { AGREEMENT_TERMS_AR, termsAcceptanceProblem } from './terms';

/**
 * Applications to the partner program.
 *
 * The Partner row stays the account; this module owns the queue in front of it.
 * An application is written first, a staff member decides, and only an approval
 * creates the Partner row and the accepted agreement. A refused application
 * keeps its row and its reason instead of disappearing.
 */

/** The application still in flight for a member, or null. */
export async function openApplicationFor(userId: string) {
  const rows = await prisma.partnerApplication.findMany({
    where: { applicantUserId: userId },
    orderBy: { createdAt: 'desc' },
    take: 5
  });
  return rows.find((row) => !isFinalApplicationStatus(row.status)) ?? null;
}

/** The newest application of any state, for showing the outcome to the member. */
export async function latestApplicationFor(userId: string) {
  return prisma.partnerApplication.findFirst({
    where: { applicantUserId: userId },
    orderBy: { createdAt: 'desc' }
  });
}

/**
 * Submits an application. Idempotent: a member with an application in flight
 * gets that row back instead of a second one, and a member who is already a
 * partner is refused.
 *
 * The acceptance is checked here, not only on the page: the request has to
 * carry the version the applicant actually read, and the version and hash are
 * stamped from the server's own copy of the terms. A request with no version
 * is refused rather than recorded as agreement.
 */
export async function submitApplication(
  userId: string,
  input: { note?: string; parentCode?: string; termsVersion: string }
) {
  const problem = termsAcceptanceProblem(input.termsVersion);
  if (problem === 'AGREEMENT_VERSION_REQUIRED') {
    throw new ApiError(422, 'لازم توافق على اتفاقية الشراكة قبل ما تبعت الطلب.', problem);
  }
  if (problem === 'AGREEMENT_VERSION_STALE') {
    throw new ApiError(409, 'اتفاقية الشراكة اتحدّثت. راجع البنود ووافق على النسخة الجديدة.', problem);
  }

  const partner = await prisma.partner.findUnique({ where: { userId }, select: { id: true } });
  if (partner) throw new ApiError(409, 'عندك حساب شريك بالفعل.', 'PARTNER_EXISTS');

  const open = await openApplicationFor(userId);
  if (open) return open;

  const parentCode = input.parentCode?.trim().toUpperCase() || null;

  return prisma.partnerApplication.create({
    data: {
      applicantUserId: userId,
      parentCode,
      note: input.note?.trim().slice(0, 300) || null,
      termsVersion: AGREEMENT_VERSION,
      termsHash: agreementHash(AGREEMENT_VERSION, AGREEMENT_TERMS_AR)
    }
  });
}

/** The queue the partner desk works through, oldest first. */
export async function reviewQueue(take = 100) {
  return prisma.partnerApplication.findMany({
    where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
    orderBy: { createdAt: 'asc' },
    take,
    include: { applicant: { select: { id: true, username: true, email: true, pointsBalance: true, createdAt: true } } }
  });
}

/**
 * Decides an application. Approval creates the Partner row (or reuses one) and
 * records the accepted agreement; rejection only closes the application with a
 * reason. Both are guarded by the state machine in foundation.ts, so a decided
 * application cannot be decided again.
 */
export async function decideApplication(input: {
  applicationId: string;
  actorId: string;
  decision: 'APPROVED' | 'REJECTED';
  level?: PartnerLevel;
  decisionNote?: string;
  ip?: string | null;
}) {
  const application = await prisma.partnerApplication.findUnique({
    where: { id: input.applicationId }
  });
  if (!application) throw new ApiError(404, 'الطلب مش موجود.', 'APPLICATION_NOT_FOUND');
  if (!canTransitionApplication(application.status, input.decision)) {
    throw new ApiError(409, 'الطلب ده اتحسم خلاص.', 'APPLICATION_CLOSED');
  }

  // No signature, no approval. An application with no recorded terms version
  // predates the acceptance step or was written by hand; approving it would
  // mean hashing today's terms into a row the applicant never agreed to. The
  // desk sends them back through the form instead.
  if (input.decision === 'APPROVED' && !application.termsVersion) {
    throw new ApiError(409, 'الطلب ده من غير موافقة مسجلة على الاتفاقية. ابعته للعضو يقدمه من جديد.', 'AGREEMENT_NOT_RECORDED');
  }

  const reviewedAt = new Date();
  const decisionNote = input.decisionNote?.trim().slice(0, 300) || null;

  if (input.decision === 'REJECTED') {
    const row = await prisma.partnerApplication.update({
      where: { id: application.id },
      data: { status: 'REJECTED', reviewedById: input.actorId, reviewedAt, decisionNote }
    });
    // A decision nobody is told about is a decision the member finds by luck.
    await notify({
      userId: application.applicantUserId,
      type: 'SYSTEM',
      title: 'طلب الشراكة ما تمّش',
      body: (decisionNote ? `السبب: ${decisionNote}` : 'تقدر تراجع الشروط وتقدم تاني في أي وقت.').slice(0, 200),
      link: '/partner'
    }).catch(() => null);
    return { application: row, partner: null };
  }

  // Resolve everything that needs its own query before the write batch.
  const existing = await prisma.partner.findUnique({
    where: { userId: application.applicantUserId },
    select: { id: true, code: true, parentId: true }
  });
  const code = existing?.code ?? (await ensureReferralCode(application.applicantUserId));

  let parentId: string | null = existing?.parentId ?? null;
  if (!parentId && application.parentCode) {
    const parent = await prisma.partner.findUnique({
      where: { code: application.parentCode },
      select: { id: true, userId: true, status: true }
    });
    if (parent && parent.userId !== application.applicantUserId && parent.status === 'ACTIVE') {
      parentId = parent.id;
    }
  }

  const version = application.termsVersion!;
  const termsHash = application.termsHash ?? agreementHash(version, AGREEMENT_TERMS_AR);

  const [partner, row] = await prisma.$transaction(async (tx) => {
    const partnerRow = existing
      ? await tx.partner.update({
          where: { id: existing.id },
          data: { status: 'ACTIVE', level: input.level ?? 'AGENT', approvedAt: reviewedAt, parentId }
        })
      : await tx.partner.create({
          data: {
            userId: application.applicantUserId,
            code,
            level: input.level ?? 'AGENT',
            status: 'ACTIVE',
            parentId,
            note: application.note,
            approvedAt: reviewedAt
          }
        });

    await tx.partnerAgreement.upsert({
      where: { partnerId_version: { partnerId: partnerRow.id, version } },
      create: {
        partnerId: partnerRow.id,
        version,
        termsHash,
        acceptedAt: application.createdAt,
        acceptedIpHash: hashPart(input.ip ?? null)
      },
      update: {}
    });

    const applicationRow = await tx.partnerApplication.update({
      where: { id: application.id },
      data: {
        status: 'APPROVED',
        partnerId: partnerRow.id,
        reviewedById: input.actorId,
        reviewedAt,
        decisionNote
      }
    });

    return [partnerRow, applicationRow] as const;
  });

  await notify({
    userId: application.applicantUserId,
    type: 'SYSTEM',
    title: 'اتقبلت في برنامج الشركاء ✅',
    body: `كودك ${partner.code}. عمولتك بتتسجل نقاط وبتتحول لرصيدك بعد اعتماد الإدارة.`.slice(0, 200),
    link: '/partner'
  }).catch(() => null);

  return { application: row, partner };
}

/** Agreements a partner has accepted, newest first. */
export async function agreementsFor(partnerId: string) {
  return prisma.partnerAgreement.findMany({
    where: { partnerId },
    orderBy: { acceptedAt: 'desc' }
  });
}
