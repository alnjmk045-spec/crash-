import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ok, handleError, readJson, ApiError } from '@/lib/http';
import { hasPermission } from '@/lib/rbac';
import { oracleActor, requireOracleStaff } from '@/lib/oracle/guard';
import { coreEntries, searchKnowledge, type KnowledgeEntry } from '@/lib/oracle/knowledge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The knowledge base behind ORACLE.
 *
 * GET searches the platform's own entries plus what staff wrote. POST adds an
 * entry. Writing needs `help.manage` or `settings.write`; reading is open to
 * anyone who can use the assistant.
 */
export async function GET(req: Request) {
  try {
    const actor = await oracleActor();
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim();

    // Writers can ask for the archived and draft entries too, so an entry can be
    // restored. Everyone else only ever sees published ones.
    const includeHidden =
      url.searchParams.get('includeArchived') === '1' &&
      (hasPermission({ ...actor.user, permissions: actor.permissions }, 'help.manage') ||
        hasPermission({ ...actor.user, permissions: actor.permissions }, 'settings.write'));

    const manual = await prisma.oracleKnowledgeEntry.findMany({
      where: includeHidden ? {} : { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      take: 200
    });

    const entries: KnowledgeEntry[] = [
      ...coreEntries(),
      ...manual.map((row) => ({
        id: row.id,
        slug: row.slug,
        titleAr: row.titleAr,
        titleEn: row.titleEn ?? '',
        bodyAr: row.bodyAr,
        bodyEn: row.bodyEn ?? '',
        tags: row.tags ?? [],
        audiences: row.audiences,
        source: 'manual' as const
      }))
    ];

    const statusById = new Map(manual.map((row) => [row.id, row.status]));
    const decorate = <T extends { id: string; source: string }>(r: T) => ({
      ...r,
      status: statusById.get(r.id) ?? 'PUBLISHED'
    });

    if (q) {
      const found = searchKnowledge({ query: q, entries, audience: actor.audience, take: 12 });
      return ok({ query: q, results: found.map(decorate) });
    }

    return ok({
      query: '',
      results: entries
        .filter((e) => e.audiences.includes(actor.audience) || includeHidden)
        .map((e) => decorate({ id: e.id, title: e.titleAr, body: e.bodyAr, source: e.source, score: 0, tags: e.tags, audiences: e.audiences }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const createSchema = z.object({
  titleAr: z.string().trim().min(3).max(160),
  titleEn: z.string().trim().max(160).optional(),
  bodyAr: z.string().trim().min(10).max(20000),
  bodyEn: z.string().trim().max(20000).optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(12).optional(),
  audiences: z.array(z.enum(['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT'])).min(1).max(4),
  status: z.enum(['PUBLISHED', 'DRAFT']).optional()
});

function slugify(input: string, fallback: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || fallback;
}

export async function POST(req: Request) {
  try {
    const actor = await oracleActor();
    await requireOracleStaff(actor);
    const principal = { ...actor.user, permissions: actor.permissions };
    if (!hasPermission(principal, 'help.manage') && !hasPermission(principal, 'settings.write')) {
      throw new ApiError(403, 'كتابة قاعدة المعرفة محتاجة صلاحية help.manage أو settings.write', 'ORACLE_KB_FORBIDDEN');
    }

    const body = createSchema.parse(await readJson(req));
    const slug = `${slugify(body.titleEn || body.titleAr, 'oracle-entry')}-${Date.now().toString(36).slice(-4)}`;

    const entry = await prisma.oracleKnowledgeEntry.create({
      data: {
        slug,
        titleAr: body.titleAr,
        titleEn: body.titleEn ?? null,
        bodyAr: body.bodyAr,
        bodyEn: body.bodyEn ?? null,
        tags: body.tags ?? [],
        audiences: body.audiences,
        source: 'manual',
        status: body.status ?? 'PUBLISHED',
        createdBy: actor.user.id
      },
      select: { id: true, slug: true, titleAr: true, status: true }
    });

    return ok({ entry }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
