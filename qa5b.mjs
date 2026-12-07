import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
await prisma.partner.update({ where: { code: 'QA5D2' }, data: { level: 'AGENT' } });
console.log('d2 now AGENT');
await prisma.$disconnect();
