import { createSign } from 'crypto';
import { prisma } from './db';

/**
 * Native Android push through Firebase Cloud Messaging (HTTP v1).
 *
 * Needs one server secret: FCM_SERVICE_ACCOUNT_JSON (the Firebase service
 * account key, as JSON text). Without it every call is a quiet no-op, so web
 * push keeps working exactly as before.
 */

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

let account: ServiceAccount | null | undefined;
let tokenCache: { value: string; exp: number } | null = null;

function loadAccount(): ServiceAccount | null {
  if (account !== undefined) return account;
  try {
    const raw = process.env.FCM_SERVICE_ACCOUNT_JSON;
    if (!raw) return (account = null);
    const j = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    account = j.project_id && j.client_email && j.private_key ? { project_id: j.project_id, client_email: j.client_email, private_key: String(j.private_key).replace(/\\n/g, '\n') } : null;
  } catch {
    account = null;
  }
  return account;
}

export function fcmConfigured(): boolean {
  return loadAccount() !== null;
}

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function accessToken(acc: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.exp - 60 > now) return tokenCache.value;
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(
    JSON.stringify({
      iss: acc.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    })
  );
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(acc.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64u(sig)}` })
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!res.ok || !j.access_token) throw new Error('fcm-auth');
  tokenCache = { value: j.access_token, exp: now + (j.expires_in ?? 3600) };
  return j.access_token;
}

export type FcmPayload = { title: string; body?: string; url?: string; tag?: string };

/** Sends to every Android device of one user. Dead tokens are pruned. */
export async function fcmToUser(userId: string, p: FcmPayload): Promise<{ sent: number; failed: number }> {
  const acc = loadAccount();
  if (!acc) return { sent: 0, failed: 0 };
  const tokens = await prisma.fcmToken.findMany({ where: { userId } });
  if (tokens.length === 0) return { sent: 0, failed: 0 };
  let at: string;
  try {
    at = await accessToken(acc);
  } catch {
    return { sent: 0, failed: tokens.length };
  }
  let sent = 0;
  let failed = 0;
  await Promise.all(
    tokens.map(async (t) => {
      try {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: {
              token: t.token,
              // Data-only + high priority: the app builds the notification, so it shows even when closed.
              data: { title: p.title, body: p.body ?? '', url: p.url ?? '/', tag: p.tag ?? 'fortress' },
              android: { priority: 'HIGH', ttl: '86400s' }
            }
          })
        });
        if (res.ok) {
          sent += 1;
        } else {
          failed += 1;
          if (res.status === 404 || res.status === 400 || res.status === 403) {
            const err = await res.text().catch(() => '');
            if (/UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND/.test(err)) await prisma.fcmToken.delete({ where: { id: t.id } }).catch(() => null);
          }
        }
      } catch {
        failed += 1;
      }
    })
  );
  return { sent, failed };
}
