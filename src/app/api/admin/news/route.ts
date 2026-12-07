import { z } from 'zod';
import { requireStaff } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  titleAr: z.string().trim().min(4).max(120),
  bodyAr: z.string().trim().min(20).max(4000),
  category: z.string().trim().max(20).default('UPDATE'),
  pinned: z.boolean().default(false)
});

function slugFor(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  return `${base || 'update'}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Writes an update. Staff only. */
export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'users.write');
    const body = schema.parse(await readJson(req));
    const created = await prisma.platformUpdate.create({
      data: {
        slug: slugFor(body.titleAr),
        titleAr: body.titleAr,
        bodyAr: body.bodyAr,
        category: body.category.toUpperCase(),
        pinned: body.pinned
      }
    });
    return ok({ update: created }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
