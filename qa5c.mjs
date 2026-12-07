import { PrismaClient } from '@prisma/client';
import { SignJWT } from 'jose';
const prisma = new PrismaClient();
const secret = new TextEncoder().encode(process.env.AUTH_SECRET);
const u = await prisma.user.findUnique({ where: { username: 'qa5d2' } });
const token = await new SignJWT({ sub: u.id, username: u.username, role: u.role, isRoot: false })
  .setProtectedHeader({ alg: 'HS256' }).setIssuedAt()
  .setExpirationTime(Math.floor(Date.now() / 1000) + 3600).setIssuer('fortress-v3').sign(secret);
console.log(token);
await prisma.$disconnect();
