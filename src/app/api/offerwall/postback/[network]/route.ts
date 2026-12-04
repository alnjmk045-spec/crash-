import { prisma } from '@/lib/db';
import { clientIp } from '@/lib/http';
import { hashIp } from '@/lib/antifraud';
import {
  creditConversion,
  getOfferwallConfig,
  isOfferwallNetwork,
  isReversal,
  pickParam,
  reverseConversion,
  verifyPostback
} from '@/lib/offerwall';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Server-to-server postback from an offerwall network.
 *
 * The network calls this, never the browser. The response is plain text because
 * that is what the walls read: "1" accepted, "0" rejected.
 */

const USER_KEYS = ['userId', 'user_id', 'subid', 'sub_id', 'subId', 'external_id', 'externalId', 'uid'];
const TXID_KEYS = ['transaction_id', 'transactionId', 'txid', 'tx_id', 'oid', 'payout_id', 'payoutId', 'id'];
const AMOUNT_KEYS = ['amount', 'reward', 'points', 'virtual_currency', 'currency_amount', 'payout'];

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

async function readParams(req: Request): Promise<{ params: Record<string, string>; rawQuery: string }> {
  const url = new URL(req.url);
  const params: Record<string, string> = {};
  url.searchParams.forEach((value, k) => {
    params[k] = value;
  });

  if (req.method === 'POST') {
    const type = req.headers.get('content-type') || '';
    if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
      const form = await req.formData().catch(() => null);
      form?.forEach((value, k) => {
        if (typeof value === 'string') params[k] = value;
      });
    } else if (type.includes('application/json')) {
      const body = await req.json().catch(() => null);
      if (body && typeof body === 'object') {
        for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
          if (typeof v === 'string' || typeof v === 'number') params[k] = String(v);
        }
      }
    }
  }

  return { params, rawQuery: url.search.replace(/^\?/, '') };
}

async function handle(req: Request, network: string): Promise<Response> {
  if (!isOfferwallNetwork(network)) return text('0', 404);

  const config = await getOfferwallConfig();
  const settings = config.networks[network];
  if (!settings.secret) return text('0', 503);

  const { params, rawQuery } = await readParams(req);
  if (!verifyPostback(settings.secret, params, rawQuery)) return text('0', 403);

  const userId = pickParam(params, USER_KEYS);
  const transactionId = pickParam(params, TXID_KEYS);
  if (!userId || !transactionId) return text('0', 400);

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) return text('0', 404);

  if (isReversal(params)) {
    await reverseConversion(network, transactionId);
    return text('1');
  }

  const amount = Number(pickParam(params, AMOUNT_KEYS) || '0');
  if (!Number.isFinite(amount) || amount <= 0) return text('0', 400);

  await creditConversion(
    { network, transactionId, userId: user.id, amount, raw: params, ipHash: hashIp(clientIp(req)) },
    settings.creditsPerUnit
  );

  return text('1');
}

export async function GET(req: Request, ctx: { params: { network: string } }) {
  return handle(req, ctx.params.network);
}

export async function POST(req: Request, ctx: { params: { network: string } }) {
  return handle(req, ctx.params.network);
}
