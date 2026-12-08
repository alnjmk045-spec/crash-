import crypto from 'node:crypto';

/**
 * Partner API keys and webhook signing. Pure functions only, so the quoting,
 * scope and signature rules can be tested without a database or a network.
 * A key is stored as a SHA-256 hash: the plaintext is shown once at creation
 * and never kept, so a database copy cannot be replayed against the API.
 */

export const PARTNER_API_SCOPES = [
  { id: 'partner.read', ar: 'قراءة بيانات الشريك' },
  { id: 'agents.read', ar: 'قراءة شبكة الوكلاء' },
  { id: 'commissions.read', ar: 'قراءة العمولات' },
  { id: 'reports.read', ar: 'قراءة التقارير' }
] as const;

export type PartnerApiScope = (typeof PARTNER_API_SCOPES)[number]['id'];
export const PARTNER_API_SCOPE_IDS: string[] = PARTNER_API_SCOPES.map((s) => s.id);

export const PARTNER_WEBHOOK_EVENTS = [
  { id: 'partner.approved', ar: 'اعتماد شريك' },
  { id: 'agent.joined', ar: 'انضمام وكيل' },
  { id: 'agent.left', ar: 'انسحاب وكيل' },
  { id: 'commission.created', ar: 'عمولة جديدة' },
  { id: 'commission.paid', ar: 'عمولة مدفوعة' }
] as const;

export type PartnerWebhookEvent = (typeof PARTNER_WEBHOOK_EVENTS)[number]['id'];
export const PARTNER_WEBHOOK_EVENT_IDS: string[] = PARTNER_WEBHOOK_EVENTS.map((e) => e.id);

const KEY_PREFIX = 'fp_live_';

export function hashApiKey(plain: string): string {
  return crypto.createHash('sha256').update(plain).digest('hex');
}

/** A new key plus the prefix the desk keeps, so keys can be told apart later. */
export function generateApiKey(): { plain: string; prefix: string; hash: string } {
  const plain = KEY_PREFIX + crypto.randomBytes(24).toString('base64url');
  return { plain, prefix: plain.slice(0, KEY_PREFIX.length + 6), hash: hashApiKey(plain) };
}

/** Unknown or duplicate scopes are dropped rather than rejected one by one. */
export function cleanScopes(input: unknown): PartnerApiScope[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const s of input) if (typeof s === 'string' && PARTNER_API_SCOPE_IDS.includes(s)) seen.add(s);
  return [...seen] as PartnerApiScope[];
}

export function cleanEvents(input: unknown): PartnerWebhookEvent[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const s of input) if (typeof s === 'string' && PARTNER_WEBHOOK_EVENT_IDS.includes(s)) seen.add(s);
  return [...seen] as PartnerWebhookEvent[];
}

export function hasScope(scopes: string[], scope: PartnerApiScope): boolean {
  return scopes.includes(scope);
}

/** The header value a partner's endpoint receives. */
export function signWebhook(secret: string, timestampSeconds: number, body: string): string {
  const mac = crypto.createHmac('sha256', secret).update(`${timestampSeconds}.${body}`).digest('hex');
  return `t=${timestampSeconds},v1=${mac}`;
}

/** True only for a signature we could have produced, inside the tolerance. */
export function verifyWebhookSignature(
  secret: string,
  header: string,
  body: string,
  nowSeconds: number,
  toleranceSeconds = 300
): boolean {
  const parts = header.split(',').reduce<Record<string, string>>((acc, piece) => {
    const i = piece.indexOf('=');
    if (i > 0) acc[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
    return acc;
  }, {});
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v1) return false;
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(parts.v1, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sealKey(): Buffer {
  const base = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || 'fortress-dev-secret';
  return crypto.createHash('sha256').update(`fortress-webhook:${base}`).digest();
}

export function newWebhookSecret(): string {
  return 'whsec_' + crypto.randomBytes(24).toString('base64url');
}

/** Webhooks have to sign with the raw secret, so it is sealed, not hashed. */
export function sealSecret(secret: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', sealKey(), iv);
  const enc = Buffer.concat([c.update(secret, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), enc.toString('base64url'), c.getAuthTag().toString('base64url')].join('.');
}

export function openSecret(sealed: string): string | null {
  try {
    const [v, ivb, encb, tagb] = sealed.split('.');
    if (v !== 'v1' || !ivb || !encb || !tagb) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', sealKey(), Buffer.from(ivb, 'base64url'));
    d.setAuthTag(Buffer.from(tagb, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(encb, 'base64url')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Only public https endpoints. A partner URL is server-side input, so loopback,
 * private ranges and plain http are refused before anything is sent.
 */
export function webhookUrlProblem(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return 'الرابط غير صالح';
  }
  if (url.protocol !== 'https:') return 'الرابط لازم يبدأ بـ https';
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return 'العنوان داخلي';
  }
  if (host.startsWith('[') || host.includes(':')) return 'العنوان داخلي';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    const privateRange =
      a === 0 || a === 10 || a === 127 ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 169 && b === 254);
    if (privateRange) return 'العنوان داخلي';
  }
  return null;
}

/** The body and headers one delivery carries. Kept separate so it can be tested. */
export function webhookRequest(
  secret: string,
  event: string,
  payload: unknown,
  nowMs: number
): { body: string; headers: Record<string, string> } {
  const body = JSON.stringify({ event, sentAt: new Date(nowMs).toISOString(), data: payload });
  const t = Math.floor(nowMs / 1000);
  return {
    body,
    headers: {
      'content-type': 'application/json',
      'x-fortress-event': event,
      'x-fortress-signature': signWebhook(secret, t, body)
    }
  };
}

/** One delivery attempt. Failures are counted by the caller, never thrown. */
export async function deliverWebhook(args: {
  url: string;
  secret: string;
  event: string;
  payload: unknown;
  nowMs?: number;
}): Promise<{ ok: boolean; status: number }> {
  const nowMs = args.nowMs ?? Date.now();
  const { body, headers } = webhookRequest(args.secret, args.event, args.payload, nowMs);
  try {
    const res = await fetch(args.url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(8000)
    });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
