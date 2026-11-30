/**
 * Google AdMob server-side verification (SSV) helpers.
 *
 * When a rewarded ad is completed, Google calls our callback URL with a set of
 * query parameters plus an RSA signature. We verify that signature against
 * Google's published verifier keys before crediting anything, so points can
 * only ever come from a real ad view.
 *
 * Docs: https://developers.google.com/admob/android/ssv
 */

import crypto from 'node:crypto';

const KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const KEY_TTL_MS = 12 * 60 * 60 * 1000;

export type VerifierKey = { keyId: number; pem: string; base64: string };

let cache: { keys: VerifierKey[]; fetchedAt: number } | null = null;

/** Fetches (and memoises) Google's SSV verifier keys. */
export async function getVerifierKeys(force = false): Promise<VerifierKey[]> {
  if (!force && cache && Date.now() - cache.fetchedAt < KEY_TTL_MS) return cache.keys;

  const res = await fetch(KEYS_URL, { cache: 'no-store' });
  if (!res.ok) throw new Error(`verifier-keys fetch failed: ${res.status}`);
  const json = (await res.json()) as { keys?: VerifierKey[] };
  const keys = (json.keys || []).filter((k) => k && k.pem);
  if (!keys.length) throw new Error('verifier-keys empty');
  cache = { keys, fetchedAt: Date.now() };
  return keys;
}

export type SsvPayload = {
  adNetwork: string | null;
  adUnit: string | null;
  customData: string | null;
  keyId: number | null;
  rewardAmount: number;
  rewardItem: string | null;
  signature: string | null;
  timestamp: string | null;
  transactionId: string | null;
  userId: string | null;
};

export function parseSsvPayload(params: URLSearchParams): SsvPayload {
  const num = (v: string | null) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    adNetwork: params.get('ad_network'),
    adUnit: params.get('ad_unit'),
    customData: params.get('custom_data'),
    keyId: params.get('key_id') ? num(params.get('key_id')) : null,
    rewardAmount: num(params.get('reward_amount')),
    rewardItem: params.get('reward_item'),
    signature: params.get('signature'),
    timestamp: params.get('timestamp'),
    transactionId: params.get('transaction_id'),
    userId: params.get('user_id')
  };
}

/**
 * Rebuilds the signed message. Google signs the raw query string with the
 * `signature` (and, depending on SDK version, `key_id`) parameter removed, so we
 * try the small set of documented variants and accept the first that verifies.
 */
function candidateMessages(rawQuery: string): string[] {
  const pairs = rawQuery.split('&').filter(Boolean);
  const strip = (names: string[]) =>
    pairs
      .filter((p) => {
        const key = p.split('=')[0] || '';
        return !names.includes(key);
      })
      .join('&');

  const out = new Set<string>();
  for (const names of [['signature'], ['signature', 'key_id']]) {
    const m = strip(names);
    out.add(m);
    out.add(decodeURIComponent(m));
  }
  return [...out];
}

function decodeSignature(sig: string): Buffer[] {
  const variants = [sig, decodeURIComponent(sig)];
  const buffers: Buffer[] = [];
  for (const v of variants) {
    buffers.push(Buffer.from(v.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));
  }
  return buffers;
}

/**
 * Verifies the SSV callback signature. Returns true only for a payload that was
 * really signed by Google.
 */
export async function verifySsvSignature(rawQuery: string, payload: SsvPayload): Promise<boolean> {
  if (!payload.signature) return false;

  let keys: VerifierKey[];
  try {
    keys = await getVerifierKeys();
  } catch {
    return false;
  }

  const usable = payload.keyId ? keys.filter((k) => k.keyId === payload.keyId) : keys;
  const candidates = usable.length ? usable : keys;
  const messages = candidateMessages(rawQuery);
  const signatures = decodeSignature(payload.signature);

  for (const key of candidates) {
    for (const message of messages) {
      for (const sig of signatures) {
        try {
          const ok = crypto.createVerify('RSA-SHA256').update(message).verify(key.pem, sig);
          if (ok) return true;
        } catch {
          /* try the next combination */
        }
      }
    }
  }

  // A key rotation may have happened between our cache and Google's answer.
  try {
    const fresh = await getVerifierKeys(true);
    for (const key of fresh) {
      for (const message of messages) {
        for (const sig of signatures) {
          try {
            if (crypto.createVerify('RSA-SHA256').update(message).verify(key.pem, sig)) return true;
          } catch {
            /* ignore */
          }
        }
      }
    }
  } catch {
    /* ignore */
  }

  return false;
}
