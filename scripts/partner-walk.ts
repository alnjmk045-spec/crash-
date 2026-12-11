/**
 * Walks the partner lane end to end against a throwaway database: apply,
 * approve, bring a member through the chain, accrue, approve the commission,
 * see the points land, then reverse one that was never paid.
 *
 * No production contact, no money, no cash commission.
 *
 *   DATABASE_URL=postgresql://... npx tsx scripts/partner-walk.ts
 */
import { prisma } from '../src/lib/db';
import { ensureReferralCode } from '../src/lib/referral';
import { submitApplication, decideApplication, reviewQueue } from '../src/lib/partner/applications';
import { accrueCommissions, approveCommissions, reverseCommission, partnerStats } from '../src/lib/partners';
import { AGREEMENT_VERSION } from '../src/lib/partner/foundation';

let failures = 0;
const line = (s: string) => console.log(s);
function check(name: string, ok: boolean, detail = '') {
  if (ok) line(`PASS  ${name}${detail ? ' :: ' + detail : ''}`);
  else { failures++; line(`FAIL  ${name}${detail ? ' :: ' + detail : ''}`); }
}

async function main() {
  await prisma.notification.deleteMany({});
  await prisma.commissionEntry.deleteMany({});
  await prisma.partnerApplication.deleteMany({});
  await prisma.partnerAgreement.deleteMany({});
  await prisma.partner.deleteMany({});
  await prisma.pointsLedger.deleteMany({});
  await prisma.user.deleteMany({});

  const mk = (username: string) =>
    prisma.user.create({ data: { email: `${username}@local.test`, username, passwordHash: 'x', pointsBalance: 0 } });

  const admin = await mk('walk_admin');
  const applicantA = await mk('walk_partner_a');
  const applicantB = await mk('walk_partner_b');
  const member = await mk('walk_member');

  line('--- 1. applying needs the agreement version');
  const codeA = await ensureReferralCode(applicantA.id);
  const appA = await submitApplication(applicantA.id, { note: 'الشريك الأول', termsVersion: AGREEMENT_VERSION });
  check('application is in the queue', (await reviewQueue()).length === 1, `code=${codeA}`);

  line('--- 2. the desk approves, and only then is there a partner');
  const approvedA = await decideApplication({ applicationId: appA.id, actorId: admin.id, decision: 'APPROVED', level: 'DIRECTOR' });
  check('partner created and active', approvedA.partner?.status === 'ACTIVE');
  check('level recorded', approvedA.partner?.level === 'DIRECTOR');
  check('agreement signed with a version and a hash', (await prisma.partnerAgreement.count({ where: { partnerId: approvedA.partner!.id } })) === 1);
  check('the applicant was told', (await prisma.notification.count({ where: { userId: applicantA.id } })) === 1);

  line('--- 3. a second partner joins under the first');
  const appB = await submitApplication(applicantB.id, { note: 'تحت الأول', termsVersion: AGREEMENT_VERSION, parentCode: approvedA.partner!.code });
  const approvedB = await decideApplication({ applicationId: appB.id, actorId: admin.id, decision: 'APPROVED', level: 'MANAGER' });
  check('second partner active', approvedB.partner?.status === 'ACTIVE');
  check('second partner sits under the first', approvedB.partner?.parentId === approvedA.partner!.id);

  line('--- 4. a rejected application keeps its reason and tells the member');
  const applicantC = await mk('walk_partner_c');
  const appC = await submitApplication(applicantC.id, { note: 'مرفوض', termsVersion: AGREEMENT_VERSION });
  const rejected = await decideApplication({ applicationId: appC.id, actorId: admin.id, decision: 'REJECTED', decisionNote: 'بيانات ناقصة' });
  check('rejection recorded', rejected.application.status === 'REJECTED');
  check('no partner row for a rejection', (await prisma.partner.count({ where: { userId: applicantC.id } })) === 0);
  check('the applicant was told why', (await prisma.notification.count({ where: { userId: applicantC.id } })) === 1);

  line('--- 5. a member comes in under the second partner and earns');
  await prisma.user.update({ where: { id: member.id }, data: { referredById: applicantB.id } });
  await prisma.pointsLedger.create({
    data: { userId: member.id, amount: 1000, reason: 'VIDEO_WATCHED', balanceAfter: 1000 }
  });
  await prisma.user.update({ where: { id: member.id }, data: { pointsBalance: 1000 } });

  line('--- 6. accrual pays three levels, ten three and one percent');
  const run = await accrueCommissions({ hours: 48 });
  const entries = await prisma.commissionEntry.findMany({ orderBy: { level: 'asc' } });
  check('two rows written, one per level in the chain', entries.length === 2, `written=${run.written}`);
  const l1 = entries.find((e) => e.level === 1);
  const l2 = entries.find((e) => e.level === 2);
  check('level one is ten percent of the earning', l1?.amountPoints === 100, `${l1?.amountPoints} points`);
  check('level two is three percent', l2?.amountPoints === 30, `${l2?.amountPoints} points`);
  check('nothing is paid on accrual', (await prisma.user.findUnique({ where: { id: applicantB.id } }))!.pointsBalance === 0);

  line('--- 7. approving pays points, once');
  const paid = await approveCommissions(entries.map((e) => e.id), admin.id);
  check('two rows paid', paid.paid === 2, JSON.stringify({ paid: paid.paid }));
  check('level one partner got 100 points', (await prisma.user.findUnique({ where: { id: applicantB.id } }))!.pointsBalance === 100);
  check('level two partner got 30 points', (await prisma.user.findUnique({ where: { id: applicantA.id } }))!.pointsBalance === 30);
  const again = await approveCommissions(entries.map((e) => e.id), admin.id);
  check('a second approval pays nothing', again.paid === 0);
  check('balances unchanged after the retry', (await prisma.user.findUnique({ where: { id: applicantB.id } }))!.pointsBalance === 100);

  line('--- 8. an unpaid row can be reversed, a paid one cannot');
  const fresh = await prisma.commissionEntry.create({
    data: { partnerId: approvedB.partner!.id, sourceUserId: member.id, level: 1, basisPoints: 1000, rateBps: 1000, amountPoints: 10, status: 'PENDING', dedupeKey: 'walk-reverse-1' }
  });
  const reversed = await reverseCommission(fresh.id, 'اختبار');
  check('pending row reverses', reversed.status === 'REVERSED');
  let paidRefused = false;
  try { await reverseCommission(entries[0].id, 'اختبار'); } catch { paidRefused = true; }
  check('paid row refuses reversal', paidRefused);

  line('--- 9. the partner sees the numbers');
  const stats = await partnerStats(approvedB.partner!.id);
  check('stats count the approved points', stats.approvedPoints === 100, JSON.stringify(stats));

  line('--- 10. nobody was paid in cash anywhere in this walk');
  check('no payout row was created', (await prisma.payout.count()) === 0);

  line(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
  await prisma.$disconnect();
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => { console.error('WALK CRASHED', e); process.exit(2); });
