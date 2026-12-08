import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import fs from 'node:fs';
const p = new PrismaClient();
if (process.argv[2] === 'del') {
  const id = fs.readFileSync('/tmp/sess_p.txt', 'utf8').trim().split(' ')[1];
  await p.staffMember.deleteMany({ where: { userId: id } });
  try { await p.loginSession.deleteMany({ where: { userId: id } }); } catch {}
  await p.user.delete({ where: { id } });
  console.log('deleted, qa left', await p.user.count({ where: { email: { endsWith: '@qa.invalid' } } }));
} else {
  const tag = 'qap' + Math.random().toString(36).slice(2, 7);
  const pw = await bcrypt.hash('Qa-' + Math.random().toString(36).slice(2), 10);
  const u = await p.user.create({ data: { username: tag, email: tag + '@qa.invalid', passwordHash: pw, role: 'STAFF', emailVerified: true, totpEnabled: true } });
  await p.staffMember.create({ data: { userId: u.id, department: 'administrator', title: 'QA promotions', permissions: ['users.read','settings.read','settings.write'] } });
  const tok = await new SignJWT({ sub: u.id, username: u.username, role: u.role, isRoot: false })
    .setProtectedHeader({ alg: 'HS256' }).setIssuer('fortress-v3').setIssuedAt().setExpirationTime('1h')
    .sign(new TextEncoder().encode(process.env.AUTH_SECRET));
  fs.writeFileSync('/tmp/sess_p.txt', `staff ${u.id} ${tok}\n`);
  console.log('created', u.username);
}
await p.$disconnect();
