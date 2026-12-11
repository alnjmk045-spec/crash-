import { prisma } from '../src/lib/db';
(async () => {
  await prisma.user.deleteMany({ where: { email: 'wallet.local@local.test' } });
  const u = await prisma.user.create({
    data: { email: 'wallet.local@local.test', username: 'wallet_local', passwordHash: 'x', pointsBalance: 12000, verified: true,
      createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000) }
  });
  await prisma.pointsLedger.createMany({ data: [
    { userId: u.id, amount: 10000, reason: 'TOPUP_CONFIRMED', note: 'شحن', balanceAfter: 10000 },
    { userId: u.id, amount: 2000, reason: 'VIDEO_WATCHED', note: 'مشاهدة', balanceAfter: 12000 }
  ]});
  console.log(u.id);
  await prisma.$disconnect();
})();
