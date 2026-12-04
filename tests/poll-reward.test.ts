import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_POLL_REWARD } from '../src/lib/polls';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('poll vote reward', () => {
  it('defaults to 500 points and reads the poll.reward setting', () => {
    expect(DEFAULT_POLL_REWARD).toBe(500);
    const lib = src('lib/polls.ts');
    expect(lib).toContain("'poll.reward'");
    expect(lib).toContain('POLL_REWARD');
  });

  it('pays once per member per poll through the ledger idempotency key', () => {
    const lib = src('lib/polls.ts');
    expect(lib).toContain('idempotencyKey: `poll:${pollId}:${userId}`');
    expect(lib).toContain('ALREADY_VOTED');
  });

  it('never applies the earn multiplier to the reward', () => {
    const lib = src('lib/polls.ts');
    expect(lib).not.toContain('boost: true');
    expect(lib).not.toContain('points/redeem');
    expect(lib).not.toContain('earnings/payout');
  });

  it('shows the reward to members honestly', () => {
    expect(src('app/polls/page.tsx')).toContain('مرة واحدة لكل استطلاع');
    expect(src('app/api/polls/route.ts')).toContain('pollReward');
  });
});
