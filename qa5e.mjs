import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const u = await prisma.user.update({ where: { username: 'qa5staff' }, data: { totpEnabled: true } });
console.log('staff 2fa flag', u.totpEnabled);
await prisma.$disconnect();
