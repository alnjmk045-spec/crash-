import * as webPushModule from 'web-push';

// `web-push` is CommonJS; depending on the bundler the callable API lands on
// the namespace itself or on `.default`.
const webpush = ((webPushModule as unknown as { default?: typeof webPushModule }).default ??
  webPushModule) as typeof webPushModule;
import { prisma } from './db';
import { fcmToUser } from './fcm';

/**
 * Web Push (background notifications).
 *
 * VAPID keys are generated once and stored in the Setting table so the
 * platform works without any manual env setup. If the operator prefers env
 * vars, VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT win.
 */

const PUB_KEY = 'push.vapid.public';
const PRIV_KEY = 'push.vapid.private';

let cached: { publicKey: string; privateKey: string } | null = null;

async function readSetting(key: string): Promise<string | null> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return typeof row?.value === 'string' ? row.value : null;
}

export async function getVapid(): Promise<{ publicKey: string; privateKey: string }> {
  if (cached) return cached;

  const envPub = process.env.VAPID_PUBLIC_KEY;
  const envPriv = process.env.VAPID_PRIVATE_KEY;
  if (envPub && envPriv) {
    cached = { publicKey: envPub, privateKey: envPriv };
    return cached;
  }

  let pub = await readSetting(PUB_KEY);
  let priv = await readSetting(PRIV_KEY);

  if (!pub || !priv) {
    const generated = webpush.generateVAPIDKeys();
    pub = generated.publicKey;
    priv = generated.privateKey;
    await prisma.$transaction([
      prisma.setting.upsert({ where: { key: PUB_KEY }, create: { key: PUB_KEY, value: pub }, update: { value: pub } }),
      prisma.setting.upsert({ where: { key: PRIV_KEY }, create: { key: PRIV_KEY, value: priv }, update: { value: priv } })
    ]);
  }

  cached = { publicKey: pub, privateKey: priv };
  return cached;
}

/**
 * Whether background push can actually run, without generating keys as a side
 * effect. The platform self-generates VAPID keys on first use, so a console that
 * only looks at env vars reports "not configured" for a working setup.
 */
export async function pushConfigured(): Promise<boolean> {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return true;
  const [pub, priv] = await Promise.all([readSetting(PUB_KEY), readSetting(PRIV_KEY)]);
  return Boolean(pub && priv);
}

export type PushPayload = {
  title: string;
  body?: string;
  url?: string;
  icon?: string;
  /** large picture shown in the notification (https URL or same-site path) */
  image?: string;
  tag?: string;
};

async function client() {
  const { publicKey, privateKey } = await getVapid();
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@fortress.app';
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return webpush;
}

/** Sends to every device of a single user. Dead endpoints are pruned. */
export async function pushToUser(userId: string, payload: PushPayload): Promise<{ sent: number; failed: number }> {
  // Native Android devices first (no-op when FCM is not configured or the user has no app token).
  const native = await fcmToUser(userId, { title: payload.title, body: payload.body, url: payload.url, tag: payload.tag }).catch(() => ({ sent: 0, failed: 0 }));
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  if (subs.length === 0) return native;

  const wp = await client();
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await wp.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
          { TTL: 60 * 60 * 24 }
        );
        sent += 1;
      } catch (err) {
        failed += 1;
        const status = (err as { statusCode?: number }).statusCode;
        // 403 = the device was subscribed with a different VAPID key. Drop it so
        // the client re-subscribes with the current key on its next visit.
        if (status === 403 || status === 404 || status === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => null);
        }
      }
    })
  );

  return { sent: sent + native.sent, failed: failed + native.failed };
}

/** Sends to a list of users in small batches to stay inside serverless limits. */
export async function pushToUsers(userIds: string[], payload: PushPayload) {
  let sent = 0;
  let failed = 0;
  const CHUNK = 25;
  for (let i = 0; i < userIds.length; i += CHUNK) {
    const slice = userIds.slice(i, i + CHUNK);
    const results = await Promise.all(slice.map((id) => pushToUser(id, payload)));
    for (const r of results) {
      sent += r.sent;
      failed += r.failed;
    }
  }
  return { sent, failed };
}
