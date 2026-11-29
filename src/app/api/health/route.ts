import { prisma } from '@/lib/db';
import { ok, handleError } from '@/lib/http';
import { storageConfigured } from '@/lib/storage';
import { isPayoutsEnabled } from '@/lib/earnings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const started = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    return ok({
      status: 'healthy',
      database: 'connected',
      latencyMs: Date.now() - started,
      storage: storageConfigured() ? 'configured' : 'not_configured',
      payouts: isPayoutsEnabled() ? 'enabled' : 'disabled',
      version: '3.0.0',
      time: new Date().toISOString()
    });
  } catch (e) {
    return handleError(e);
  }
}
