import { describe, expect, it } from 'vitest';
import {
  PARTNER_API_SCOPE_IDS,
  cleanEvents,
  cleanScopes,
  generateApiKey,
  hasScope,
  hashApiKey,
  newWebhookSecret,
  openSecret,
  sealSecret,
  signWebhook,
  verifyWebhookSignature,
  webhookRequest,
  webhookUrlProblem
} from '@/lib/partner/api-keys';

describe('partner api keys', () => {
  it('gives every key a distinct plaintext and prefix', () => {
    const a = generateApiKey();
    const b = generateApiKey();
    expect(a.plain).not.toBe(b.plain);
    expect(a.plain.startsWith('fp_live_')).toBe(true);
    expect(a.prefix.length).toBeLessThan(a.plain.length);
    expect(b.prefix.startsWith('fp_live_')).toBe(true);
  });

  it('stores only a hash, and the same key always hashes the same', () => {
    const { plain, hash } = generateApiKey();
    expect(hash).toBe(hashApiKey(plain));
    expect(hash).not.toContain(plain);
    expect(hash).toHaveLength(64);
  });

  it('drops unknown scopes and duplicates instead of keeping them', () => {
    expect(cleanScopes(['partner.read', 'partner.read', 'admin.everything', 7])).toEqual(['partner.read']);
    expect(cleanScopes(null)).toEqual([]);
    expect(cleanScopes(['reports.read', 'agents.read'])).toEqual(['reports.read', 'agents.read']);
  });

  it('never hands out a scope outside the published list', () => {
    expect(cleanScopes(PARTNER_API_SCOPE_IDS.concat(['wallet.write']))).not.toContain('wallet.write');
  });

  it('checks a scope only when it is present', () => {
    expect(hasScope(['partner.read'], 'partner.read')).toBe(true);
    expect(hasScope(['reports.read'], 'partner.read')).toBe(false);
  });

  it('drops unknown webhook events', () => {
    expect(cleanEvents(['commission.paid', 'money.moved'])).toEqual(['commission.paid']);
  });
});

describe('webhook signing', () => {
  it('signs the timestamp with the body, not the body alone', () => {
    const a = signWebhook('s3cret', 1000, '{"a":1}');
    const b = signWebhook('s3cret', 1001, '{"a":1}');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^t=1000,v1=[0-9a-f]{64}$/);
  });

  it('verifies a signature it produced', () => {
    const body = '{"event":"commission.paid"}';
    const header = signWebhook('s3cret', 1700000000, body);
    expect(verifyWebhookSignature('s3cret', header, body, 1700000000)).toBe(true);
  });

  it('rejects a tampered body, a wrong secret and a stale timestamp', () => {
    const body = '{"event":"commission.paid"}';
    const header = signWebhook('s3cret', 1700000000, body);
    expect(verifyWebhookSignature('s3cret', header, '{"event":"commission.created"}', 1700000000)).toBe(false);
    expect(verifyWebhookSignature('other', header, body, 1700000000)).toBe(false);
    expect(verifyWebhookSignature('s3cret', header, body, 1700000000 + 4000)).toBe(false);
  });

  it('refuses a header it cannot parse', () => {
    expect(verifyWebhookSignature('s3cret', 'garbage', '{}', 1700000000)).toBe(false);
    expect(verifyWebhookSignature('s3cret', 't=1700000000', '{}', 1700000000)).toBe(false);
  });

  it('builds the delivery headers a partner endpoint reads', () => {
    const req = webhookRequest('s3cret', 'agent.joined', { code: 'QA1' }, 1700000000000);
    expect(req.headers['x-fortress-event']).toBe('agent.joined');
    expect(req.headers['x-fortress-signature']).toMatch(/^t=1700000000,v1=/);
    expect(JSON.parse(req.body)).toMatchObject({ event: 'agent.joined', data: { code: 'QA1' } });
  });

  it('round-trips a sealed secret and refuses a tampered one', () => {
    const secret = newWebhookSecret();
    const sealed = sealSecret(secret);
    expect(sealed.startsWith('v1.')).toBe(true);
    expect(openSecret(sealed)).toBe(secret);
    expect(openSecret(sealed.slice(0, -4) + 'AAAA')).toBeNull();
    expect(openSecret('nonsense')).toBeNull();
  });
});

describe('webhook url guard', () => {
  it('accepts a public https endpoint', () => {
    expect(webhookUrlProblem('https://partner.example.com/hooks/fortress')).toBeNull();
  });

  it('refuses plain http', () => {
    expect(webhookUrlProblem('http://partner.example.com/hook')).toBe('الرابط لازم يبدأ بـ https');
  });

  it('refuses loopback, private ranges and internal names', () => {
    expect(webhookUrlProblem('https://127.0.0.1/hook')).toBe('العنوان داخلي');
    expect(webhookUrlProblem('https://10.0.0.5/hook')).toBe('العنوان داخلي');
    expect(webhookUrlProblem('https://192.168.1.10/hook')).toBe('العنوان داخلي');
    expect(webhookUrlProblem('https://172.20.1.1/hook')).toBe('العنوان داخلي');
    expect(webhookUrlProblem('https://localhost:3000/hook')).toBe('العنوان داخلي');
    expect(webhookUrlProblem('https://db.internal/hook')).toBe('العنوان داخلي');
  });

  it('refuses something that is not a url', () => {
    expect(webhookUrlProblem('partner.example')).toBe('الرابط غير صالح');
  });
});
