import { afterEach, describe, expect, it } from 'vitest';
import { roundDigest } from '@/lib/casino/crash-round';

const original = {
  nodeEnv: process.env.NODE_ENV,
  crashSecret: process.env.CRASH_ROUND_SECRET,
  authSecret: process.env.AUTH_SECRET
};

afterEach(() => {
  if (original.nodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = original.nodeEnv;
  if (original.crashSecret === undefined) delete process.env.CRASH_ROUND_SECRET;
  else process.env.CRASH_ROUND_SECRET = original.crashSecret;
  if (original.authSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = original.authSecret;
});

describe('production crash round secret', () => {
  it('fails closed when production has no configured secret', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.CRASH_ROUND_SECRET;
    delete process.env.AUTH_SECRET;
    expect(() => roundDigest(42)).toThrow(/must be configured in production/);
  });

  it('uses the configured crash secret in production', () => {
    process.env.NODE_ENV = 'production';
    process.env.CRASH_ROUND_SECRET = 'test-only-secret-that-is-long-enough';
    delete process.env.AUTH_SECRET;
    expect(roundDigest(42)).toMatch(/^[0-9a-f]{64}$/);
  });
});
