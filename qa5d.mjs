import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const p = await prisma.partner.findUnique({ where: { code: 'QA5D2' } });
await prisma.partnerAgreement.upsert({
  where: { partnerId_version: { partnerId: p.id, version: '2026-12-07-v1' } },
  update: {}, create: { partnerId: p.id, version: '2026-12-07-v1', termsHash: 'qa5' }
});
console.log('d2 agreement added');
await prisma.$disconnect();
