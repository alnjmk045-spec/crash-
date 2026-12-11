/**
 * Walks the whole top-up path against a throwaway local database: file,
 * pending guard, confirm, credit, double-confirm, reject, expiry, and a
 * simulated ledger failure. No production contact, no real money, no
 * provider: the confirmation step is the only writer, exactly as in prod.
 *
 *   DATABASE_URL=postgresql://... npx tsx scripts/topup-walk.ts
 */
import { prisma } from '../src/lib/db';
import { setSetting } from '../src/lib/settings';
import { topUpConfig, createTopUpRequest, decideTopUpRequest, cancelTopUpRequest, expireStaleTopUps } from '../src/lib/topups';

const line = (s: string) => console.log(s);
let failures = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) line(`PASS  ${name}${detail ? ' :: ' + detail : ''}`);
  else {
    failures++;
    line(`FAIL  ${name}${detail ? ' :: ' + detail : ''}`);
  }
}
async function expectThrow(name: string, code: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    check(name, false, 'no error thrown');
  } catch (e) {
    const anyE = e as { code?: string; message?: string };
    check(name, anyE.code === code, `code=${anyE.code ?? anyE.message}`);
  }
}

async function main() {
  // Clean slate inside this throwaway database only.
  await prisma.notification.deleteMany({});
  await prisma.auditLog.deleteMany({});
  await prisma.pointsLedger.deleteMany({});
  await prisma.topUpRequest.deleteMany({});
  await prisma.user.deleteMany({});

  const member = await prisma.user.create({
    data: { email: 'walk.member@local.test', username: 'walk_member', passwordHash: 'x', pointsBalance: 0 }
  });
  const owner = await prisma.user.create({
    data: { email: 'walk.owner@local.test', username: 'walk_owner', passwordHash: 'x', role: 'ROOT_ADMIN', isRoot: true }
  });

  await setSetting('topupEnabled', true);
  await setSetting('vodafoneCashNumber', '01000000000');

  line('--- 1. what the member sees when the screen opens');
  const cfg = await topUpConfig();
  check('screen is open', cfg.open === true, `rate=${cfg.egpPer1000Points} min=${cfg.minPoints} max=${cfg.maxPoints}`);
  check('one route shown', cfg.routes.length === 1 && cfg.routes[0].method === 'VODAFONE_CASH');

  line('--- 2. a bad amount is refused before anything is filed');
  await expectThrow('below the minimum is refused', 'BAD_POINTS', () =>
    createTopUpRequest({ userId: member.id, points: 500, method: 'VODAFONE_CASH' })
  );
  await expectThrow('a method with no route is refused', 'BAD_METHOD', () =>
    createTopUpRequest({ userId: member.id, points: 1000, method: 'BANK' })
  );
  check('nothing was filed by the refused attempts', (await prisma.topUpRequest.count()) === 0);

  line('--- 3. filing');
  const req = await createTopUpRequest({ userId: member.id, points: 1000, method: 'VODAFONE_CASH', reference: '01099999999' });
  check('request is PENDING', req.status === 'PENDING');
  check('price fixed at 12 EGP per 1000', req.amountCents === 1200, `${req.amountCents} piastres`);
  check('owner was notified', (await prisma.notification.count({ where: { userId: owner.id } })) === 1);
  check('no points moved on filing', (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 0);
  check('no ledger row on filing', (await prisma.pointsLedger.count()) === 0);

  line('--- 4. one waiting request at a time');
  await expectThrow('a second waiting request is refused', 'TOPUP_PENDING', () =>
    createTopUpRequest({ userId: member.id, points: 1000, method: 'VODAFONE_CASH' })
  );

  line('--- 5. the member cancels their own request');
  const cancelMe = await createTopUpRequest({ userId: member.id, points: 2000, method: 'VODAFONE_CASH' }).catch(() => null);
  check('cancel test skipped: still one pending (expected)', cancelMe === null);

  line('--- 6. the owner confirms the money arrived');
  const decided = await decideTopUpRequest({ id: req.id, reviewerId: owner.id, approve: true });
  check('request is PAID', decided.status === 'PAID');
  check('ledger row is linked', typeof decided.ledgerId === 'string' && decided.ledgerId!.length > 0);
  const after = await prisma.user.findUnique({ where: { id: member.id } });
  check('balance credited exactly 1000', after!.pointsBalance === 1000, `balance=${after!.pointsBalance}`);
  const ledger = await prisma.pointsLedger.findMany({ where: { userId: member.id } });
  check('one ledger row, reason TOPUP_CONFIRMED', ledger.length === 1 && ledger[0].reason === 'TOPUP_CONFIRMED');
  check('ledger row carries balanceAfter', ledger[0].balanceAfter === 1000);
  check('member told it landed', (await prisma.notification.count({ where: { userId: member.id } })) === 1);

  line('--- 7. the same request cannot be confirmed twice');
  await expectThrow('a second confirm is refused', 'ALREADY_DECIDED', () =>
    decideTopUpRequest({ id: req.id, reviewerId: owner.id, approve: true })
  );
  check('still exactly 1000 points', (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 1000);
  check('still exactly one ledger row', (await prisma.pointsLedger.count()) === 1);

  line('--- 8. the owner rejects a request');
  const req2 = await createTopUpRequest({ userId: member.id, points: 3000, method: 'VODAFONE_CASH' });
  const rejected = await decideTopUpRequest({ id: req2.id, reviewerId: owner.id, approve: false, reviewNote: 'المبلغ مجاش' });
  check('request is REJECTED', rejected.status === 'REJECTED');
  check('no points for a rejected request', (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 1000);
  check('no ledger row for a rejected request', (await prisma.pointsLedger.count()) === 1);

  line('--- 9. a request ages out instead of blocking the member forever');
  const stale = await createTopUpRequest({ userId: member.id, points: 1000, method: 'VODAFONE_CASH' });
  await prisma.topUpRequest.update({
    where: { id: stale.id },
    data: { createdAt: new Date(Date.now() - 49 * 60 * 60 * 1000) }
  });
  const fresh = await createTopUpRequest({ userId: member.id, points: 1000, method: 'VODAFONE_CASH' });
  const staleNow = await prisma.topUpRequest.findUnique({ where: { id: stale.id } });
  check('the aged-out request is EXPIRED', staleNow!.status === 'EXPIRED', `status=${staleNow!.status}`);
  check('the member could file a new one', fresh.status === 'PENDING');
  check('expiry credited nothing', (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 1000);
  await expectThrow('an expired request cannot be confirmed', 'TOPUP_EXPIRED', () =>
    decideTopUpRequest({ id: stale.id, reviewerId: owner.id, approve: true })
  );

  line('--- 10. the member withdraws a request before the owner acts');
  const canceled = await cancelTopUpRequest({ id: fresh.id, userId: member.id });
  check('request is CANCELED', canceled.status === 'CANCELED');
  await expectThrow('a canceled request cannot be confirmed', 'ALREADY_DECIDED', () =>
    decideTopUpRequest({ id: fresh.id, reviewerId: owner.id, approve: true })
  );

  line('--- 11. a ledger failure leaves the request exactly where it was');
  const req3 = await createTopUpRequest({ userId: member.id, points: 1000, method: 'VODAFONE_CASH' });
  await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION walk_fail_ledger() RETURNS trigger AS $$
    BEGIN
      IF NEW.reason = 'TOPUP_CONFIRMED' THEN RAISE EXCEPTION 'simulated ledger failure'; END IF;
      RETURN NEW;
    END; $$ LANGUAGE plpgsql;
  `);
  await prisma.$executeRawUnsafe(`CREATE TRIGGER walk_fail_ledger BEFORE INSERT ON "PointsLedger" FOR EACH ROW EXECUTE FUNCTION walk_fail_ledger();`);
  let threw = false;
  try {
    await decideTopUpRequest({ id: req3.id, reviewerId: owner.id, approve: true });
  } catch {
    threw = true;
  }
  await prisma.$executeRawUnsafe(`DROP TRIGGER walk_fail_ledger ON "PointsLedger";`);
  await prisma.$executeRawUnsafe(`DROP FUNCTION walk_fail_ledger();`);
  check('the confirm threw', threw);
  const req3Now = await prisma.topUpRequest.findUnique({ where: { id: req3.id } });
  check('request is still PENDING, not PAID with nothing behind it', req3Now!.status === 'PENDING', `status=${req3Now!.status}`);
  check('no ledgerId left behind', req3Now!.ledgerId === null);
  check('no reviewer left behind', req3Now!.reviewerId === null);
  check('balance unchanged', (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 1000);

  line('--- 12. and it can be confirmed normally afterwards');
  const retried = await decideTopUpRequest({ id: req3.id, reviewerId: owner.id, approve: true });
  check('retry credits once', retried.status === 'PAID' && (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance === 2000);

  line('--- 13. the queue the owner sees is empty of ghosts');
  check('expire sweep finds nothing left to age out', (await expireStaleTopUps()) === 0);

  const totals = {
    requests: await prisma.topUpRequest.count(),
    paid: await prisma.topUpRequest.count({ where: { status: 'PAID' } }),
    ledger: await prisma.pointsLedger.count(),
    balance: (await prisma.user.findUnique({ where: { id: member.id } }))!.pointsBalance
  };
  line('--- totals ' + JSON.stringify(totals));
  line(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
  await prisma.$disconnect();
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('WALK CRASHED', e);
  process.exit(2);
});
