import { prisma } from '../db';
import { ApiError } from '../http';

/**
 * FORTRESS PROVIDER LAYER
 *
 * Every external game provider is wrapped by an adapter that implements this
 * interface. The rest of the platform never talks to a provider directly, so a
 * new provider is one file plus one row in the database.
 *
 * Hard rules:
 *  - Only demo-mode integrations are allowed until a signed contract exists.
 *  - Provider credentials live in server env vars, never in the client bundle.
 *  - Every call is logged to ProviderLog for incident review.
 */

export type ProviderGameDTO = {
  externalId: string;
  title: string;
  category: string;
  thumbnail?: string;
  demo: boolean;
  raw?: unknown;
};

export type LaunchResult = {
  url: string;
  sessionId: string;
  expiresAt: string;
};

export type SessionCheck = {
  valid: boolean;
  balance?: number;
  currency?: string;
  reason?: string;
};

export interface GameProviderAdapter {
  /** Stable adapter id, stored in Provider.adapter. */
  readonly id: string;
  /** Human name for the admin console. */
  readonly name: string;
  /** Whether this adapter is demo-only (true for every adapter pre-license). */
  readonly demoOnly: boolean;

  /** Verifies credentials and returns provider health. */
  authenticate(): Promise<{ ok: boolean; message?: string }>;
  /** Pulls the provider catalogue. */
  syncCatalog(): Promise<ProviderGameDTO[]>;
  /** Returns current status for monitoring. */
  status(): Promise<'ACTIVE' | 'DEGRADED' | 'DISABLED'>;
  /** Creates a launch URL/session for a user. */
  launch(input: { userId: string; externalId: string; demo: boolean }): Promise<LaunchResult>;
  /** Validates a provider session before any balance movement. */
  validateSession(sessionId: string): Promise<SessionCheck>;
}

export async function logProvider(
  providerId: string,
  action: string,
  message: string,
  level: 'info' | 'warn' | 'error' = 'info',
  meta?: unknown
) {
  await prisma.providerLog
    .create({ data: { providerId, action, message, level, meta: (meta as object) ?? undefined } })
    .catch(() => {});
}

export async function getProvider(slug: string) {
  const provider = await prisma.provider.findUnique({ where: { slug } });
  if (!provider) throw new ApiError(404, 'المزوّد غير موجود', 'PROVIDER_NOT_FOUND');
  return provider;
}

export async function syncProvider(slug: string, adapter: GameProviderAdapter) {
  const provider = await getProvider(slug);
  if (provider.status === 'DISABLED') {
    throw new ApiError(403, 'المزوّد معطّل', 'PROVIDER_DISABLED');
  }
  const auth = await adapter.authenticate();
  if (!auth.ok) {
    await logProvider(provider.id, 'authenticate', auth.message ?? 'auth failed', 'error');
    throw new ApiError(502, 'فشل التحقق من المزوّد', 'PROVIDER_AUTH_FAILED');
  }
  const games = await adapter.syncCatalog();
  let synced = 0;
  for (const g of games) {
    await prisma.providerGame.upsert({
      where: { providerId_externalId: { providerId: provider.id, externalId: g.externalId } },
      create: {
        providerId: provider.id,
        externalId: g.externalId,
        title: g.title,
        category: g.category,
        thumbnail: g.thumbnail,
        demo: g.demo,
        raw: (g.raw as object) ?? undefined
      },
      update: {
        title: g.title,
        category: g.category,
        thumbnail: g.thumbnail,
        demo: g.demo,
        raw: (g.raw as object) ?? undefined,
        syncedAt: new Date()
      }
    });
    synced++;
  }
  await prisma.provider.update({ where: { id: provider.id }, data: { lastSyncAt: new Date() } });
  await logProvider(provider.id, 'sync', `synced ${synced} games`);
  return { synced };
}
