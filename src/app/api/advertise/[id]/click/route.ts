import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Count a click on a sponsored ad, then send the visitor to the advertiser. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const ad = await prisma.adRequest.findUnique({ where: { id: params.id } });
  const home = new URL('/', process.env.NEXT_PUBLIC_APP_URL || 'https://fortress-play.vercel.app');
  if (!ad || ad.status !== 'PAID') return NextResponse.redirect(home);
  await prisma.adRequest.update({ where: { id: ad.id }, data: { clicks: { increment: 1 } } }).catch(() => null);
  return NextResponse.redirect(ad.linkUrl);
}
