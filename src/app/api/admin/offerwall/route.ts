import { prisma } from '@/lib/db';
import { ok, fail, handleError, readJson } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { getOfferwallConfig, OFFERWALL_NETWORKS, isOfferwallNetwork, DEFAULT_CREDITS_PER_UNIT } from '@/lib/offerwall';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const saveSchema = z.object({
  enabled: z.boolean().optional(),
  networks: z
    .record(
      z.string(),
      z.object({
        appId: z.string().max(200).optional(),
        iframeUrl: z.string().max(500).optional(),
        creditsPerUnit: z.coerce.number().min(1).max(100000).optional(),
        // An empty secret means "keep the one already saved".
        secret: z.string().max(200).optional()
      })
    )
    .optional()
});

/** Admin view: recent conversions and the current wall configuration. */
export async function GET() {
  try {
    const user = await requireUser();
    await requirePermission(user, 'reports.read');

    const [config, conversions, totals] = await Promise.all([
      getOfferwallConfig(),
      prisma.offerwallConversion.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          network: true,
          transactionId: true,
          units: true,
          credits: true,
          status: true,
          createdAt: true,
          reversedAt: true,
          user: { select: { username: true } }
        }
      }),
      prisma.offerwallConversion.aggregate({
        _count: { id: true },
        _sum: { credits: true }
      })
    ]);

    const redemptions = await prisma.offerwallRedemption.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        kind: true,
        credits: true,
        status: true,
        orderId: true,
        createdAt: true,
        appliedAt: true,
        user: { select: { username: true } }
      }
    });

    const reversed = await prisma.offerwallConversion.aggregate({
      where: { status: 'REVERSED' },
      _count: { id: true },
      _sum: { credits: true }
    });

    return ok({
      config: {
        enabled: config.enabled,
        networks: OFFERWALL_NETWORKS.map((network) => ({
          network,
          appId: config.networks[network].appId,
          iframeUrl: config.networks[network].iframeUrl,
          creditsPerUnit: config.networks[network].creditsPerUnit,
          secretSet: Boolean(config.networks[network].secret)
        }))
      },
      totals: {
        count: totals._count.id,
        credits: totals._sum.credits ?? 0,
        reversedCount: reversed._count.id,
        reversedCredits: reversed._sum.credits ?? 0
      },
      redemptions: redemptions.map((r) => ({
        id: r.id,
        kind: r.kind,
        credits: r.credits,
        status: r.status,
        orderId: r.orderId,
        username: r.user.username,
        createdAt: r.createdAt,
        appliedAt: r.appliedAt
      })),
      conversions: conversions.map((c) => ({
        id: c.id,
        network: c.network,
        transactionId: c.transactionId,
        username: c.user.username,
        units: c.units,
        credits: c.credits,
        status: c.status,
        createdAt: c.createdAt,
        reversedAt: c.reversedAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Admin save: wall on/off, network ids, iframe URL, secret and the credit rate. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await requirePermission(user, 'settings.write');

    const body = saveSchema.parse(await readJson(req));

    if (typeof body.enabled === 'boolean') {
      await prisma.setting.upsert({
        where: { key: 'offerwall.enabled' },
        create: { key: 'offerwall.enabled', value: body.enabled as never, updatedBy: user.id },
        update: { value: body.enabled as never, updatedBy: user.id }
      });
    }

    for (const [network, fields] of Object.entries(body.networks ?? {})) {
      if (!isOfferwallNetwork(network)) continue;
      const writes: Array<[string, unknown]> = [];
      if (fields.appId !== undefined) writes.push([`offerwall.${network}.appId`, fields.appId.trim()]);
      if (fields.iframeUrl !== undefined) writes.push([`offerwall.${network}.iframeUrl`, fields.iframeUrl.trim()]);
      if (fields.creditsPerUnit !== undefined) writes.push([`offerwall.${network}.creditsPerUnit`, fields.creditsPerUnit]);
      // Never overwrite a stored secret with an empty field.
      if (fields.secret !== undefined && fields.secret.trim() !== '') {
        writes.push([`offerwall.${network}.secret`, fields.secret.trim()]);
      }

      for (const [key, value] of writes) {
        await prisma.setting.upsert({
          where: { key },
          create: { key, value: value as never, updatedBy: user.id },
          update: { value: value as never, updatedBy: user.id }
        });
      }
    }

    const config = await getOfferwallConfig();
    return ok({
      saved: true,
      enabled: config.enabled,
      networks: OFFERWALL_NETWORKS.map((network) => ({
        network,
        appId: config.networks[network].appId,
        iframeUrl: config.networks[network].iframeUrl,
        creditsPerUnit: config.networks[network].creditsPerUnit ?? DEFAULT_CREDITS_PER_UNIT,
        secretSet: Boolean(config.networks[network].secret)
      }))
    });
  } catch (e) {
    if (e instanceof z.ZodError) return fail(422, 'بيانات غير صالحة', 'INVALID');
    return handleError(e);
  }
}
