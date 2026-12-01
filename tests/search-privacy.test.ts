import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

describe('search API privacy', () => {
  const src = readFileSync('src/app/api/search/route.ts', 'utf8');
  it('is rate limited', () => expect(src).toMatch(/checkRateLimit\(`search:/));
  it('selects only public user fields', () => {
    expect(src).toContain('select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true, isCreator: true } } }');
    expect(src).not.toMatch(/email|phone|balance|passwordHash/i);
  });
  it('only returns published public videos', () => {
    expect(src).toContain("visibility: 'PUBLIC'");
    expect(src).toContain("status: 'PUBLISHED'");
  });
});
