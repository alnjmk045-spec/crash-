import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, handleError, readJson } from '@/lib/http';
import { APP_UPDATE_KEY, appUpdateSchema, parseAppUpdate } from '@/lib/app-update';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'settings.read');
    const row = await prisma.setting.findUnique({ where: { key: APP_UPDATE_KEY } });
    return ok({ update: parseAppUpdate(row?.value) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'notifications.send');
    const value = appUpdateSchema.parse(await readJson(req));
    await prisma.setting.upsert({
      where: { key: APP_UPDATE_KEY },
      create: { key: APP_UPDATE_KEY, value, updatedBy: actor.id },
      update: { value, updatedBy: actor.id }
    });
    return ok({ update: value });
  } catch (e) {
    return handleError(e);
  }
}
