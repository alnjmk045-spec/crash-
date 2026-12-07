import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SignJWT } from 'jose';
import crypto from 'node:crypto';
import fs from 'node:fs';

const prisma = new PrismaClient();
const secret = new TextEncoder().encode(process.env.AUTH_SECRET || process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET);
const pw = () => 'Qa5-' + crypto.randomBytes(6).toString('hex');
const out = {};

async function mkUser(username, role) {
  const password = pw();
  const user = await prisma.user.upsert({
    where: { username },
    update: { passwordHash: await bcrypt.hash(password, 12), role },
    create: { username, email: `${username}@qa.local`, passwordHash: await bcrypt.hash(password, 12), role }
  });
  return { id: user.id, username, password, role };
}

async function token(u) {
  return new SignJWT({ sub: u.id, username: u.username, role: u.role, isRoot: false })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + 3600)
    .setIssuer('fortress-v3')
    .sign(secret);
}

const partner = await mkUser('qa5partner', 'USER');
const sub = await mkUser('qa5sub', 'USER');
const staff = await mkUser('qa5staff', 'STAFF');
const d1 = await mkUser('qa5d1', 'USER');
const d2 = await mkUser('qa5d2', 'USER');
const d3 = await mkUser('qa5d3', 'USER');

async function mkPartner(u, level, parentId, code) {
  return prisma.partner.upsert({
    where: { userId: u.id },
    update: { level, parentId, status: 'ACTIVE', code },
    create: { userId: u.id, level, parentId, status: 'ACTIVE', code, approvedAt: new Date() }
  });
}

const pPartner = await mkPartner(partner, 'AGENT', null, 'QA5PARTNER');
await prisma.partnerAgreement.upsert({
  where: { partnerId_version: { partnerId: pPartner.id, version: '2026-12-07-v1' } },
  update: {},
  create: { partnerId: pPartner.id, version: '2026-12-07-v1', termsHash: 'qa5', acceptedIpHash: null }
});
const pD1 = await mkPartner(d1, 'SUB_AGENT', pPartner.id, 'QA5D1');
const pD2 = await mkPartner(d2, 'SUB_AGENT', pD1.id, 'QA5D2');
const pD3 = await mkPartner(d3, 'SUB_AGENT', pD2.id, 'QA5D3');

await prisma.staffMember.upsert({
  where: { userId: staff.id },
  update: { permissions: ['users.read', 'users.write'], active: true },
  create: { userId: staff.id, department: 'partners', title: 'QA temp', permissions: ['users.read', 'users.write'] }
});

out.partner = { ...partner, token: await token(partner) };
out.sub = { ...sub, token: await token(sub) };
out.staff = { ...staff, token: await token(staff) };
out.d3 = { ...d3, token: await token(d3) };
out.ids = { pPartner: pPartner.id, pD1: pD1.id, pD2: pD2.id, pD3: pD3.id };
fs.writeFileSync('/tmp/qa5.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ok: true, partner: partner.username, sub: sub.username, staff: staff.username, d3: d3.username }));
await prisma.$disconnect();
