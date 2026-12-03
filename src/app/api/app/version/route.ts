import { prisma } from '@/lib/db';
import { APP_UPDATE_KEY, parseAppUpdate } from '@/lib/app-update';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public. The Android app reads this (via /downloads/version.json) on launch. */
export async function GET() {
  const row = await prisma.setting.findUnique({ where: { key: APP_UPDATE_KEY } }).catch(() => null);
  return Response.json(parseAppUpdate(row?.value), { headers: { 'Cache-Control': 'no-store' } });
}
