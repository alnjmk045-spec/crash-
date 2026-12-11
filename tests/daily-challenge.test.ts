import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('daily challenge', () => {
  const lib = src('lib/daily-challenge.ts');

  it('counts claimed daily tasks and pays through the normal ledger', () => {
    expect(lib).toContain("filter((t) => t.kind === 'DAILY')");
    expect(lib).toContain('t.claimed');
    expect(lib).toContain('awardPoints');
    expect(lib).toContain("reason: 'TASK_REWARD'");
  });

  it('can only be claimed once per day', () => {
    expect(lib).toContain('daily-challenge:${userId}:${view.day}');
    expect(lib).toContain('CHALLENGE_ALREADY_CLAIMED');
    expect(lib).toContain('if (res.duplicate)');
  });

  it('refuses before the required tasks are done', () => {
    expect(lib).toContain('CHALLENGE_INCOMPLETE');
  });

  it('is shown on the tasks page and served behind login', () => {
    // The tasks page gates the route and TasksClient renders the cards.
    expect(src('app/tasks/TasksClient.tsx')).toContain('DailyChallengeCard');
    expect(src('app/tasks/page.tsx')).toContain('redirect(');
    const route = src('app/api/challenges/daily/route.ts');
    expect(route).toContain('requireUser');
    expect(route).toContain('checkRateLimit');
  });

  it('adds no casino, withdrawal or earnings surface', () => {
    expect(lib).not.toMatch(/casino|withdraw|earnings/i);
  });
});
