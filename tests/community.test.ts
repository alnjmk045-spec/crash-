import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  slugify, spaceSlug, canModerateSpace, canReadSpace, canPostInSpace, hotScore,
  extractMentions, pageSize, postSchema, commentSchema, spaceSchema, readableSpacesWhere, POST_MAX
} from '../src/lib/community';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('community spaces', () => {
  it('builds a latin slug and falls back for arabic-only names', () => {
    expect(slugify('Fortress Esports!')).toBe('fortress-esports');
    expect(slugify('مجموعة اللاعبين')).toBe('');
    expect(spaceSlug('Fortress Esports', 'ab12')).toBe('fortress-esports-ab12');
    expect(spaceSlug('مجموعة اللاعبين', 'ab12')).toBe('space-ab12');
  });

  it('only owners, moderators and staff moderators can moderate', () => {
    expect(canModerateSpace({ viewerId: 'u1', ownerId: 'u1' })).toBe(true);
    expect(canModerateSpace({ viewerId: 'u2', ownerId: 'u1', memberRole: 'MODERATOR' })).toBe(true);
    expect(canModerateSpace({ viewerId: 'u3', ownerId: 'u1', memberRole: 'MEMBER' })).toBe(false);
    expect(canModerateSpace({ viewerId: null, ownerId: 'u1' })).toBe(false);
    expect(canModerateSpace({ viewerId: 'staff', ownerId: 'u1', isStaffModerator: true })).toBe(true);
  });

  it('keeps restricted spaces to their members', () => {
    expect(canReadSpace({ visibility: 'PUBLIC', ownerId: 'u1', viewerId: null, isMember: false })).toBe(true);
    expect(canReadSpace({ visibility: 'RESTRICTED', ownerId: 'u1', viewerId: 'u2', isMember: false })).toBe(false);
    expect(canReadSpace({ visibility: 'RESTRICTED', ownerId: 'u1', viewerId: 'u2', isMember: true })).toBe(true);
    expect(canReadSpace({ visibility: 'RESTRICTED', ownerId: 'u1', viewerId: 'u1', isMember: false })).toBe(true);
    expect(readableSpacesWhere(null)).toEqual({ visibility: 'PUBLIC' });
  });

  it('requires membership to post in a restricted space', () => {
    expect(canPostInSpace({ visibility: 'PUBLIC', isMember: false, viewerId: 'u1' })).toBe(true);
    expect(canPostInSpace({ visibility: 'RESTRICTED', isMember: false, viewerId: 'u1' })).toBe(false);
    expect(canPostInSpace({ visibility: 'RESTRICTED', isMember: true, viewerId: 'u1' })).toBe(true);
    expect(canPostInSpace({ visibility: 'PUBLIC', isMember: true, viewerId: null })).toBe(false);
  });
});

describe('community feed ranking', () => {
  it('ranks a fresh engaged post above an older quiet one', () => {
    const now = new Date('2026-12-05T10:00:00Z');
    const fresh = hotScore({ likeCount: 5, commentCount: 2, createdAt: new Date('2026-12-05T09:00:00Z'), now });
    const stale = hotScore({ likeCount: 5, commentCount: 2, createdAt: new Date('2026-11-20T09:00:00Z'), now });
    expect(fresh).toBeGreaterThan(stale);
  });

  it('never divides by zero on a brand new post', () => {
    const score = hotScore({ likeCount: 0, commentCount: 0, createdAt: new Date(), now: new Date() });
    expect(Number.isFinite(score)).toBe(true);
    expect(score).toBeGreaterThan(0);
  });

  it('caps page size so a caller cannot pull the whole table', () => {
    expect(pageSize(null)).toBe(20);
    expect(pageSize('500')).toBe(50);
    expect(pageSize('0')).toBe(20);
  });
});

describe('community input', () => {
  it('validates a post, a comment and a space', () => {
    expect(postSchema.safeParse({ body: 'مرحبا بالجميع' }).success).toBe(true);
    expect(postSchema.safeParse({ body: 'x' }).success).toBe(false);
    expect(postSchema.safeParse({ body: 'x'.repeat(POST_MAX + 1) }).success).toBe(false);
    expect(commentSchema.safeParse({ body: '' }).success).toBe(false);
    expect(spaceSchema.safeParse({ name: 'مجموعة', kind: 'GROUP' }).success).toBe(true);
    expect(spaceSchema.safeParse({ name: 'م', kind: 'GROUP' }).success).toBe(false);
    expect(spaceSchema.safeParse({ name: 'مجموعة', kind: 'CHANNEL' }).success).toBe(false);
  });

  it('finds @mentions without duplicates', () => {
    expect(extractMentions('hello @kareem and @Kareem and @sam_x')).toEqual(['kareem', 'sam_x']);
    expect(extractMentions('no mentions here')).toEqual([]);
  });
});

describe('community routes keep their guards', () => {
  it('needs a signed-in member to write, like or comment', () => {
    for (const f of [
      'app/api/community/posts/route.ts',
      'app/api/community/posts/[id]/like/route.ts',
      'app/api/community/posts/[id]/comments/route.ts',
      'app/api/community/spaces/route.ts',
      'app/api/community/spaces/[slug]/join/route.ts'
    ]) {
      expect(src(f)).toContain('requireUser');
    }
  });

  it('rate limits posts, comments and likes', () => {
    expect(src('app/api/community/posts/route.ts')).toContain('community-post');
    expect(src('app/api/community/posts/[id]/comments/route.ts')).toContain('community-comment');
    expect(src('app/api/community/posts/[id]/like/route.ts')).toContain('community-like');
  });

  it('moves like and comment counters inside a transaction', () => {
    const lib = src('lib/community.ts');
    expect(lib).toMatch(/postLike\.create/);
    expect(lib).toMatch(/likeCount: \{ increment: 1 \}/);
    expect(lib).toMatch(/\$transaction/);
  });

  it('never touches points, the wallet or payouts', () => {
    for (const f of ['lib/community.ts', 'app/api/community/posts/route.ts', 'app/api/community/posts/[id]/like/route.ts', 'app/api/community/posts/[id]/comments/route.ts']) {
      const text = src(f);
      expect(text).not.toMatch(/awardPoints|pointsBalance|walletAccount|payout|earningsLedger/i);
    }
  });

  it('a closed group is not readable by post id', () => {
    const lib = src('lib/community.ts');
    expect(lib).toContain('assertCanReadPost');
    expect(lib).toMatch(/canReadSpace\(\{ visibility: space.visibility/);
    expect(src('app/api/community/posts/[id]/like/route.ts')).toContain('togglePostLike');
    expect(lib).toMatch(/await assertCanReadPost\(post, userId\)/);
  });

  it('moderation is permission based, not role-name based', () => {
    expect(src('lib/community.ts')).toContain("'community.moderate'");
    expect(src('lib/rbac.ts')).toContain("'community.moderate'");
  });
});
