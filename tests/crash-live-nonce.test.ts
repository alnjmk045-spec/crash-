import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { crashPointFor, nextCrashNonce } from '@/lib/casino/crash-live';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const SERVER_SEED = 'f'.repeat(64);
const CLIENT_SEED = 'client-seed';

describe('crash round nonce', () => {
  it('a fresh round uses an unconsumed nonce', () => {
    // The bet route spends nonce + 1 and then stores it, so the stored value is
    // already spent by the round before. A crash round takes the next one.
    for (const stored of [0, 1, 7, 41, 512]) {
      expect(nextCrashNonce(stored)).toBe(stored + 1);
    }
  });

  it('a fresh round is not priced from the nonce the previous bet spent', () => {
    const stored = 12;
    const spent = nextCrashNonce(stored);
    expect(crashPointFor(SERVER_SEED, CLIENT_SEED, spent)).not.toBe(crashPointFor(SERVER_SEED, CLIENT_SEED, stored));
  });

  it('takes the next nonce in the source, never the stored one', () => {
    const source = read('src/lib/casino/crash-live.ts');
    expect(source).toContain('nextCrashNonce(seed.nonce)');
    expect(source).not.toMatch(/crashPointFor\(\s*seed\.serverSeed,\s*seed\.clientSeed,\s*seed\.nonce\s*\)/);
  });

  it('keeps the crash point in the private state column while the round is live', () => {
    const source = read('src/lib/casino/crash-live.ts');
    expect(source).toContain('state: { crashPoint');
    expect(source).toContain('outcome: {}');
    expect(source).not.toMatch(/outcome: \{ crashPoint, startedAtMs/);
  });

  it('prices the round with the shared crash curve, not a local copy', () => {
    const server = read('src/lib/casino/crash-live.ts');
    const client = read('src/components/casino/LiveCrashClient.tsx');
    for (const source of [server, client]) {
      expect(source).toContain("from '@/lib/club/crash'");
      expect(source).not.toMatch(/GROWTH_RATE|const RATE\s*=/);
    }
    expect(server).toContain('multiplierAt');
    expect(client).toContain('multiplierAt');
  });

  it('does not settle a round on a read', () => {
    const source = read('src/lib/casino/crash-live.ts');
    const readFn = source.slice(source.indexOf('export async function readCrashRound'));
    expect(readFn).not.toContain('settleRound');
    expect(readFn).not.toContain('casinoBet.update');
  });
});
