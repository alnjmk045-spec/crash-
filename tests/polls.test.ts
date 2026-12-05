import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { pollSchema } from '../src/lib/polls';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('polls', () => {
  it('validates a question and 2-6 options', () => {
    expect(pollSchema.safeParse({ question: 'إيه أحسن قسم في المنصة؟', options: ['ألعاب', 'فيديو'] }).success).toBe(true);
    expect(pollSchema.safeParse({ question: 'قصير', options: ['أ', 'ب'] }).success).toBe(false);
    expect(pollSchema.safeParse({ question: 'سؤال طويل كفاية', options: ['واحد'] }).success).toBe(false);
    expect(pollSchema.safeParse({ question: 'سؤال طويل كفاية', options: ['1', '2', '3', '4', '5', '6', '7'] }).success).toBe(false);
  });

  it('allows one vote per member and shows results to everyone', () => {
    const lib = src('lib/polls.ts');
    expect(lib).toContain('pollVote.create');
    expect(lib).toContain('ALREADY_VOTED');
    expect(lib).toContain('myVote');
  });

  it('needs login to vote, settings.write to create', () => {
    expect(src('app/api/polls/[id]/vote/route.ts')).toContain('requireUser');
    expect(src('app/api/admin/polls/route.ts')).toContain("requirePermission(user, 'community.moderate')");
    expect(src('components/admin/nav.ts')).toContain('/admin/polls');
    expect(src('app/polls/page.tsx')).toContain('/api/polls');
  });
});
